// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Chat — context loader
// Resolves the patientContext / patientSummary / upcomingAppointments /
// diseaseRecommendations strings that get passed to chat-ms as
// pre-serialised text. The loader talks to the upstream microservices
// over the shared NATS client. chat-ms itself stays free of cross-service
// dependencies — it just reasons about the strings the gateway hands it.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy, RpcException } from '@nestjs/microservices';
import { catchError, firstValueFrom, of } from 'rxjs';

import { NATS_SERVICE } from 'src/config/services';

interface UpstreamResult<T> {
  ok: boolean;
  data?: T;
  warning?: string;
}

@Injectable()
export class ChatContextLoader {
  private readonly logger = new Logger(ChatContextLoader.name);

  constructor(@Inject(NATS_SERVICE) private readonly client: ClientProxy) {}

  // ── Patient-assistant context (patient self-service) ───────────────────

  /**
   * Loads everything the patient-assistant needs to answer a question.
   * Used when chatKind = PATIENT_ASSISTANT.
   */
  async loadPatientContext(params: { patientId: string }): Promise<{
    patientContext: string;
    upcomingAppointments: string;
    diseaseRecommendations: string;
    patientName: string;
  }> {
    const [patient, history, appts] = await Promise.all([
      this.safeSend<any>(
        'find-one-patient',
        { id: params.patientId },
        'paciente',
      ),
      this.safeSend<any>(
        'get-patient-medical-history',
        { patientId: params.patientId },
        'historial clinico',
      ),
      this.safeSend<any>(
        'find-appointments-by-patient',
        {
          patientId: params.patientId,
          limit: 5,
          page: 1,
        },
        'citas',
      ),
    ]);

    const patientName = this.extractPatientName(patient.data);

    const patientContext = history.ok
      ? this.serialiseMedicalHistory(history.data, 'patient')
      : `No se pudo cargar el historial clinico. ${history.warning ?? ''}`.trim();

    const upcomingAppointments = appts.ok
      ? this.serialiseAppointments(appts.data)
      : `No se pudieron cargar las citas. ${appts.warning ?? ''}`.trim();

    // Recommendations are pulled per-condition (we have the history already).
    const diseaseRecommendations = history.ok
      ? await this.serialiseActiveRecommendations(history.data)
      : '';

    return {
      patientContext,
      upcomingAppointments,
      diseaseRecommendations,
      patientName,
    };
  }

  // ── Clinical-assistant context (doctor reading a patient) ──────────────

  /**
   * Loads the full clinical picture the doctor-assistant needs.
   * Used when chatKind = CLINICAL_ASSISTANT.
   */
  async loadClinicalContext(params: {
    patientId: string;
    doctorName?: string;
  }): Promise<{
    patientContext: string;
    patientSummary: string;
  }> {
    const [patient, history] = await Promise.all([
      this.safeSend<any>(
        'find-one-patient',
        { id: params.patientId },
        'paciente',
      ),
      this.safeSend<any>(
        'get-patient-medical-history',
        { patientId: params.patientId },
        'historial clinico',
      ),
    ]);

    const patientSummary = patient.ok
      ? this.serialisePatientDemographics(patient.data)
      : `No se pudieron cargar los datos demograficos del paciente. ${patient.warning ?? ''}`.trim();

    const patientContext = history.ok
      ? this.serialiseMedicalHistory(history.data, 'doctor')
      : `No se pudo cargar el historial clinico. ${history.warning ?? ''}`.trim();

    return { patientContext, patientSummary };
  }

  // ── Upstream calls (with graceful failure) ─────────────────────────────

  private async safeSend<T>(
    cmd: string,
    payload: unknown,
    label: string,
  ): Promise<UpstreamResult<T>> {
    try {
      const data = await firstValueFrom(
        this.client.send({ cmd }, payload).pipe(
          catchError((err) => {
            throw err;
          }),
        ),
      );
      return { ok: true, data: data as T };
    } catch (err: any) {
      const msg =
        err?.message ??
        err?.error?.message ??
        (typeof err === 'string' ? err : 'error desconocido');
      this.logger.warn(`[${label}] fallo al consultar '${cmd}': ${msg}`);
      return { ok: false, warning: msg };
    }
  }

  // ── Serialisation helpers ──────────────────────────────────────────────

  private extractPatientName(p: any): string {
    if (!p) return '';
    const name = [p.name, p.lastName].filter(Boolean).join(' ').trim();
    return name;
  }

  private serialisePatientDemographics(p: any): string {
    if (!p) return '';
    const lines: string[] = [];
    const fullName = this.extractPatientName(p);
    if (fullName) lines.push(`Nombre: ${fullName}.`);
    if (typeof p.age === 'number') lines.push(`Edad: ${p.age} anos.`);
    if (p.ci) lines.push(`CI: ${p.ci}.`);
    if (typeof p.bloodTypeId === 'number')
      lines.push(`Tipo de sangre (id): ${p.bloodTypeId}.`);
    if (typeof p.genderId === 'number')
      lines.push(`Genero (id): ${p.genderId}.`);
    if (p.phone) lines.push(`Telefono: ${p.phone}.`);
    return lines.join(' ');
  }

  private serialiseMedicalHistory(
    h: any,
    audience: 'patient' | 'doctor',
  ): string {
    if (!h) return '';
    const parts: string[] = [];

    if (Array.isArray(h.patientConditions) && h.patientConditions.length) {
      const lines = h.patientConditions
        .filter((c: any) => !c.isDeleted)
        .map((c: any) => {
          const name = c.customConditionName ?? '(condicion registrada)';
          const status = c.status ? `, estado ${c.status}` : '';
          const date = c.diagnosisDate
            ? `, diagnosticada el ${c.diagnosisDate}`
            : '';
          return `- ${name}${status}${date}.`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Condiciones registradas: ${lines.join(' ')}`
            : `Condiciones del paciente:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.allergies) && h.allergies.length) {
      const lines = h.allergies
        .filter((a: any) => a.isActive !== false && !a.isDeleted)
        .map((a: any) => {
          const sev = a.severity ? ` (severidad: ${a.severity})` : '';
          return `- ${a.allergen}${sev}.${a.reaction ? ` Reaccion: ${a.reaction}.` : ''}`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Alergias activas: ${lines.join(' ')}`
            : `Alergias activas:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.surgeries) && h.surgeries.length) {
      const lines = h.surgeries
        .filter((s: any) => !s.isDeleted)
        .map((s: any) => {
          const date = s.surgeryDate ? ` (${s.surgeryDate})` : '';
          return `- ${s.procedureName}${date}.${s.outcome ? ` Resultado: ${s.outcome}.` : ''}`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Cirugias previas: ${lines.join(' ')}`
            : `Cirugias:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.medicalAntecedents) && h.medicalAntecedents.length) {
      const lines = h.medicalAntecedents
        .filter((a: any) => !a.isDeleted)
        .map((a: any) => {
          return `- [${a.type}] ${a.title}: ${a.details}${a.observation ? `. Obs: ${a.observation}` : ''}`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Antecedentes medicos: ${lines.join(' ')}`
            : `Antecedentes medicos:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.familyHistory) && h.familyHistory.length) {
      const lines = h.familyHistory
        .filter((f: any) => !f.isDeleted)
        .map((f: any) => {
          const name = f.conditionName ?? '(condicion registrada)';
          return `- ${f.relationship}: ${name}.${f.details ? ` ${f.details}` : ''}`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Antecedentes familiares: ${lines.join(' ')}`
            : `Antecedentes familiares:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.chronicConditions) && h.chronicConditions.length) {
      const lines = h.chronicConditions
        .filter((c: any) => !c.isDeleted && c.isActive !== false)
        .map((c: any) => {
          const name = c.customConditionName ?? c.diseaseId ?? '(condicion)';
          return `- ${name}.${c.severity ? ` Severidad: ${c.severity}.` : ''}`;
        });
      if (lines.length) {
        parts.push(
          audience === 'patient'
            ? `Enfermedades cronicas: ${lines.join(' ')}`
            : `Enfermedades cronicas:\n${lines.join('\n')}`,
        );
      }
    }

    if (Array.isArray(h.encounters) && h.encounters.length) {
      const recent = h.encounters
        .filter((e: any) => !e.isDeleted)
        .sort((a: any, b: any) =>
          (a.encounterDate ?? '') < (b.encounterDate ?? '') ? 1 : -1,
        )
        .slice(0, 5);
      if (recent.length) {
        const lines = recent.map((e: any) => {
          const date = e.encounterDate ?? '(sin fecha)';
          const reason = e.reason ?? '';
          const status = e.status ?? '';
          let entry = `- ${date} | estado: ${status} | motivo: ${reason}.`;
          if (e.vitalSigns && Object.keys(e.vitalSigns).length) {
            const v = e.vitalSigns;
            const vitals = [
              v.systolicBP && v.diastolicBP
                ? `PA ${v.systolicBP}/${v.diastolicBP}`
                : null,
              v.heartRate ? `FC ${v.heartRate}` : null,
              v.temperature ? `T ${v.temperature}` : null,
              v.oxygenSaturation ? `SatO2 ${v.oxygenSaturation}` : null,
              v.weight ? `Peso ${v.weight}` : null,
              v.height ? `Talla ${v.height}` : null,
            ]
              .filter(Boolean)
              .join(', ');
            if (vitals) entry += ` Signos vitales: ${vitals}.`;
          }
          if (Array.isArray(e.diagnoses) && e.diagnoses.length) {
            const dx = e.diagnoses
              .map((d: any) => `${d.code ?? ''} ${d.description ?? ''}`.trim())
              .join('; ');
            if (dx) entry += ` Diagnosticos: ${dx}.`;
          }
          if (Array.isArray(e.treatments) && e.treatments.length) {
            const tx = e.treatments
              .map((t: any) => t.description ?? '')
              .filter(Boolean)
              .join('; ');
            if (tx) entry += ` Tratamientos: ${tx}.`;
          }
          return entry;
        });
        parts.push(
          audience === 'patient'
            ? `Ultimas consultas: ${lines.join(' ')}`
            : `Ultimos encuentros clinicos (mas recientes primero):\n${lines.join('\n')}`,
        );
      }
    }

    return parts.length
      ? parts.join('\n\n')
      : 'Sin informacion clinica registrada.';
  }

  private serialiseAppointments(payload: any): string {
    const list = Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload)
        ? payload
        : [];
    const upcoming = list
      .filter(
        (a: any) => a && (a.status === 'PENDING' || a.status === 'CONFIRMED'),
      )
      .sort((a: any, b: any) =>
        (a.appointmentDate ?? '') > (b.appointmentDate ?? '') ? 1 : -1,
      );
    if (!upcoming.length) return 'No tiene citas pendientes registradas.';
    const lines = upcoming.slice(0, 5).map((a: any) => {
      const date = a.appointmentDate ?? '(sin fecha)';
      const time = a.startTime ? ` ${a.startTime}` : '';
      const reason = a.reason ? ` - motivo: ${a.reason}` : '';
      return `- ${date}${time}${reason} (estado: ${a.status}).`;
    });
    return `Citas proximas o pendientes:\n${lines.join('\n')}`;
  }

  /**
   * For each active patient condition, fetch its disease recommendations
   * (if any) and serialise them. We only do this for the patient-assistant
   * path, where the doctor-curated recommendations are the most valuable
   * grounded content.
   */
  private async serialiseActiveRecommendations(history: any): Promise<string> {
    const conditions = (history?.patientConditions ?? []).filter(
      (c: any) => !c.isDeleted && c.diseaseId,
    );
    if (!conditions.length) return '';
    const sections: string[] = [];
    for (const c of conditions) {
      const rec = await this.safeSend<any[]>(
        'disease.recommendations.get',
        { diseaseId: c.diseaseId },
        `recomendaciones de la enfermedad ${c.diseaseId}`,
      );
      if (rec.ok && Array.isArray(rec.data) && rec.data.length) {
        const lines = rec.data
          .map((r: any) => `- ${r.title}: ${r.body}`)
          .join('\n');
        sections.push(
          `Para la condicion ${c.customConditionName ?? c.diseaseId}:\n${lines}`,
        );
      }
    }
    return sections.join('\n\n');
  }
}

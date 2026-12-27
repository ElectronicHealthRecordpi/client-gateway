import 'dotenv/config'
import * as joi from 'joi'

interface EnvVars {
    PORT: number
    NATS_SERVERS: string[]
    WS_ALLOWED_ORIGINS: string[]
    WS_MAX_CONNECTIONS_PER_USER: number
}

const EnvsSchema = joi.object({
    PORT: joi.number().required(),
    NATS_SERVERS: joi.array().items(joi.string()).required(),
    // Optional allowlist of browser origins for the realtime socket (empty = any origin;
    // the socket is authenticated by JWT in the handshake, never by cookies).
    WS_ALLOWED_ORIGINS: joi.array().items(joi.string()).default([]),
    WS_MAX_CONNECTIONS_PER_USER: joi.number().integer().min(1).default(10),
})
    .unknown(true)

const { error, value } = EnvsSchema.validate({
    ...process.env,
    NATS_SERVERS: process.env.NATS_SERVERS?.split(','),
    WS_ALLOWED_ORIGINS: process.env.WS_ALLOWED_ORIGINS
        ? process.env.WS_ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
        : undefined,

});

if (error) {
    throw new Error(`Config validation error: ${error.message}`);
}

const envVars: EnvVars = value;
export const envs = {
    port: envVars.PORT,
    natsServers: envVars.NATS_SERVERS,
    wsAllowedOrigins: envVars.WS_ALLOWED_ORIGINS,
    wsMaxConnectionsPerUser: envVars.WS_MAX_CONNECTIONS_PER_USER,
}
// ─────────────────────────────────────────────────────────────────────────────
// client-gateway  |  Realtime — NATS events → connected browsers
// Microservices publish domain events on NATS; this controller (the gateway
// runs as a hybrid HTTP + NATS app) relays them to the right user rooms.
// ─────────────────────────────────────────────────────────────────────────────

import { Controller } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';

import { RealtimeGateway } from './realtime.gateway';

interface MessageCreatedEvent {
    message: { id: string; conversationId: string; senderId: string };
    recipientId: string;
}

interface ConversationReadEvent {
    conversationId: string;
    readerId: string;
    counterpartId: string;
    readAt: string;
    messageIds: string[];
}

@Controller()
export class RealtimeEventsController {
    constructor(private readonly realtime: RealtimeGateway) {}

    @EventPattern('messaging.message.created')
    onMessageCreated(@Payload() event: MessageCreatedEvent) {
        if (!event?.message) return;
        // Recipient sees it arrive; the sender's other tabs/devices stay in sync.
        this.realtime.emitToUser(event.recipientId, 'message:new', event.message);
        this.realtime.emitToUser(event.message.senderId, 'message:new', event.message);
    }

    @EventPattern('messaging.conversation.read')
    onConversationRead(@Payload() event: ConversationReadEvent) {
        if (!event?.conversationId) return;
        const payload = {
            conversationId: event.conversationId,
            readerId: event.readerId,
            readAt: event.readAt,
            messageIds: event.messageIds,
        };
        this.realtime.emitToUser(event.counterpartId, 'conversation:read', payload);
        this.realtime.emitToUser(event.readerId, 'conversation:read', payload);
    }

    @EventPattern('notification.changed')
    onNotificationChanged(@Payload() event: { userId: string }) {
        this.realtime.emitToUser(event?.userId, 'notification:changed', {});
    }
}

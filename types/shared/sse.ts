export interface SseEvent<T = unknown> {
  eventType: string;
  eventId: string;
  data: T;
}

export type SseEventHandlers = Record<string, (data: unknown, event: SseEvent) => void>;

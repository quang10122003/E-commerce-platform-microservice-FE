"use client";

import { useEffect, useRef, useState } from "react";
import { connectSse } from "@/lib/service/sseService";
import type { SseEvent, SseEventHandlers } from "@/types/shared/sse";

function isSseEvent(value: unknown): value is SseEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Record<string, unknown>;
  return typeof event.eventType === "string" && typeof event.eventId === "string" && "data" in event;
}

// Quản lý vòng đời SSE, tự reconnect theo EventSource và giữ Last-Event-ID của trình duyệt.
export function useSse(url: string | null, handlers: SseEventHandlers, onError: () => void, onOpen?: () => void) {
  const callbacksRef = useRef({ handlers, onError, onOpen });
  // Cho phép kết nối lại thủ công khi trình duyệt đã đóng stream do lỗi HTTP.
  const [version, setVersion] = useState(0);
  useEffect(() => { callbacksRef.current = { handlers, onError, onOpen }; }, [handlers, onError, onOpen]);
  useEffect(() => {
    if (!url) return;
    const source = connectSse(url);
    let notified = false;
    source.onmessage = (message: MessageEvent<string>) => {
      let event: unknown;
      try {
        event = JSON.parse(message.data);
      } catch {
        callbacksRef.current.onError();
        return;
      }
      if (!isSseEvent(event)) {
        callbacksRef.current.onError();
        return;
      }
      // Một stream có thể mang loại event mà màn hình hiện tại không cần xử lý.
      callbacksRef.current.handlers[event.eventType]?.(event.data, event);
    };
    source.onopen = () => { notified = false; callbacksRef.current.onOpen?.(); };
    source.onerror = () => {
      if (!notified) callbacksRef.current.onError();
      notified = true;
    };
    return () => source.close();
  }, [url, version]);

  // Chỉ nối lại stream, không gửi lại thao tác nghiệp vụ đã được BE tiếp nhận.
  const reconnect = () => setVersion((value) => value + 1);
  return { reconnect };
}

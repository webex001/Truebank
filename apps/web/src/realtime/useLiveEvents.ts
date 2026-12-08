import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { moneyMovementKeys } from "../api/hooks";
import type { LiveEvent } from "../api/types";

export type LiveStatus = "connecting" | "open" | "reconnecting";

/**
 * Subscribes to the server-sent events stream. When money moves, the affected
 * queries are invalidated so every screen refetches fresh, server-confirmed
 * data, rather than the client trying to recalculate balances itself.
 */
export function useLiveEvents(
  onEvent?: (event: LiveEvent) => void,
): LiveStatus {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    const source = new EventSource("/api/events");
    source.onopen = () => setStatus("open");
    source.onerror = () => setStatus("reconnecting"); // EventSource retries automatically
    const onMessage = (message: Event) => {
      const event = JSON.parse(
        (message as MessageEvent<string>).data,
      ) as LiveEvent;
      for (const queryKey of moneyMovementKeys)
        void queryClient.invalidateQueries({ queryKey });
      handler.current?.(event);
    };
    // `updated`: a pending card payment settled or was reversed.
    source.addEventListener("transaction.created", onMessage);
    source.addEventListener("transaction.updated", onMessage);
    return () => source.close();
  }, [queryClient]);

  return status;
}

import { EventEmitter } from "node:events";
import type { ApiTransaction } from "../serializers";

export type LiveEvent = {
  /** `updated` is sent when a pending card payment settles or is reversed. */
  type: "transaction.created" | "transaction.updated";
  transaction: ApiTransaction;
  accountBalanceMinor: number;
};

/**
 * In-process pub/sub keyed by user id.
 *
 * Trade-off: this only works with a single API instance. To scale out
 * horizontally, swap the EventEmitter for Postgres LISTEN/NOTIFY or Redis
 * pub/sub; the publish/subscribe interface stays the same.
 */
const emitter = new EventEmitter();
emitter.setMaxListeners(0);

export const bus = {
  publish(userId: string, event: LiveEvent) {
    emitter.emit(userId, event);
  },
  subscribe(userId: string, listener: (event: LiveEvent) => void) {
    emitter.on(userId, listener);
    return () => {
      emitter.off(userId, listener);
    };
  },
};

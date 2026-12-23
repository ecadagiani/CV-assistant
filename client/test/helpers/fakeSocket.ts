/**
 * Stand-in for the socket.io-client socket of src/services/socket.ts, installed by test/setup.ts.
 * A test plays the server with `receive` and reads what the client sent in `emitted`.
 */
type Listener = (...args: unknown[]) => unknown;

export type EmittedEvent = {
  event: string;
  payload: unknown;
};

class FakeSocket {
  auth: unknown = undefined;
  connected = false;
  emitted: EmittedEvent[] = [];
  private listeners = new Map<string, Listener[]>();

  connect(): this {
    this.connected = true;
    void this.receive('connect');
    return this;
  }

  /** The client closes the connection, or the test plays what cuts it, by the reason that Socket.IO gives. */
  disconnect(reason = 'io client disconnect'): this {
    if (this.connected) {
      this.connected = false;
      void this.receive('disconnect', reason);
    }
    return this;
  }

  emit(event: string, payload?: unknown): this {
    this.emitted.push({ event, payload });
    return this;
  }

  /** Payloads the client sent for one event, oldest first. */
  emittedPayloads(event: string): unknown[] {
    return this.emitted.filter((emitted) => emitted.event === event).map((emitted) => emitted.payload);
  }

  listenerCount(event: string): number {
    return this.listeners.get(event)?.length ?? 0;
  }

  /** Removes every listener, as Socket.IO does without an event. */
  off(): this {
    this.listeners.clear();
    return this;
  }

  on(event: string, listener: Listener): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener]);
    return this;
  }

  /** Plays an event sent by the server; resolves once every listener has finished. */
  async receive(event: string, ...args: unknown[]): Promise<void> {
    await Promise.all((this.listeners.get(event) ?? []).map((listener) => listener(...args)));
  }

  reset(): void {
    this.auth = undefined;
    this.connected = false;
    this.emitted = [];
    this.listeners.clear();
  }
}

export const fakeSocket = new FakeSocket();

/** Replaces the `io` default export of socket.io-client. */
export function fakeIo(): FakeSocket {
  return fakeSocket;
}

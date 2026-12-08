/**
 * Stand-in for the socket.io-client socket of src/services/socket.ts, installed by test/setup.ts.
 * A test plays the server with `receive` and reads what the client sent in `emitted`.
 */
type Listener = (...args: unknown[]) => unknown;

interface Registration {
  listener: Listener;
  once: boolean;
}

export interface EmittedEvent {
  event: string;
  payload: unknown;
}

class FakeSocket {
  auth: unknown = undefined;
  connected = false;
  emitted: EmittedEvent[] = [];
  private registrations = new Map<string, Registration[]>();

  connect(): this {
    this.connected = true;
    void this.receive('connect');
    return this;
  }

  disconnect(): this {
    if (this.connected) {
      this.connected = false;
      void this.receive('disconnect');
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
    return this.registrations.get(event)?.length ?? 0;
  }

  off(event: string, listener?: Listener): this {
    if (!listener) {
      this.registrations.delete(event);
      return this;
    }
    this.registrations.set(
      event,
      (this.registrations.get(event) ?? []).filter((registration) => registration.listener !== listener),
    );
    return this;
  }

  on(event: string, listener: Listener): this {
    this.registrations.set(event, [...(this.registrations.get(event) ?? []), { listener, once: false }]);
    return this;
  }

  once(event: string, listener: Listener): this {
    this.registrations.set(event, [...(this.registrations.get(event) ?? []), { listener, once: true }]);
    return this;
  }

  /** Plays an event sent by the server; resolves once every listener has finished. */
  async receive(event: string, ...args: unknown[]): Promise<void> {
    const registrations = this.registrations.get(event) ?? [];
    this.registrations.set(
      event,
      registrations.filter((registration) => !registration.once),
    );
    await Promise.all(registrations.map((registration) => registration.listener(...args)));
  }

  reset(): void {
    this.auth = undefined;
    this.connected = false;
    this.emitted = [];
    this.registrations.clear();
  }
}

export const fakeSocket = new FakeSocket();

/** Replaces the `io` default export of socket.io-client. */
export function fakeIo(): FakeSocket {
  return fakeSocket;
}

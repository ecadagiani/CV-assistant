import type { PopulatedConversation } from '../../models/conversation/index.ts';
import type { ChatErrorMiddleware, ChatMiddleware, ChatSocket } from '../types.ts';

import { logError } from '../../utils/logger/index.ts';

/** A middleware of any chain: nothing checks that a step accepts what the previous one passes. */
type AnyChatMiddleware = ChatMiddleware<never, unknown>;

type Handler = (...args: unknown[]) => Promise<void> | void;
/** A middleware with its socket and conversation: it wraps the rest of the chain. */
type Layer = (next: Handler) => Handler;
type HandleError = (err: unknown, args?: unknown[]) => void;

function compose(middlewares: Layer[], handleError: HandleError): Layer {
  const [first] = middlewares;
  if (first === undefined) {
    return (next) => next;
  }

  if (middlewares.length === 1) {
    return first;
  }

  // return a function, who call the first middleware with the next function and the arg
  return middlewares.reduce((acc, middleware) => (nextMiddleware) => {
    // loop throught each middleware and create a new function, with all previous encapsuled in it
    const middlewareWithNext = middleware(nextMiddleware);
    return acc(async (...args) => {
      // Create a new function who encapsuled actual middleware with try catch block
      try {
        await middlewareWithNext(...args);
      } catch (err) {
        handleError(err, args);
      }
    });
  }); // no initial value, acc is the first middleware, and reduce start to loop from the second middleware
}

class ChatMiddlewareSystem {
  conversation: PopulatedConversation;
  errorMiddlewares: ChatErrorMiddleware[] = [];
  middlewares: AnyChatMiddleware[] = [];
  socket: ChatSocket;

  constructor(socket: ChatSocket, conversation: PopulatedConversation) {
    this.socket = socket;
    this.conversation = conversation;
  }

  /**
   * Runs the chain on the arguments of a socket event.
   *
   * @returns What the last middleware passes to `next`, or undefined when a middleware throws. Never
   *   settles when a middleware stops the chain.
   */
  async execute(sessionArgs: unknown): Promise<unknown> {
    try {
      // The cast gives up the types of the steps: see AnyChatMiddleware
      const middlewaresWithSocket = this.middlewares.map(
        (middleware) => middleware(this.socket, this.conversation) as Layer,
      );
      const res = await new Promise((resolve) => {
        try {
          const chainedMiddlewares = compose(middlewaresWithSocket, this.#handleError.bind(this))(resolve);
          // A chain that does not return a promise throws here, into the catch below
          (chainedMiddlewares(sessionArgs) as Promise<void>).catch((err: unknown) => {
            this.#handleError(err);
          });
        } catch (err) {
          this.#handleError(err);
        }
      });
      return res;
    } catch (err) {
      this.#handleError(err);
      return undefined;
    }
  }

  onError(errorMiddleware: ChatErrorMiddleware): void {
    this.errorMiddlewares.push(errorMiddleware);
  }

  setConversation(conversation: PopulatedConversation): void {
    this.conversation = conversation;
  }

  setSocket(socket: ChatSocket): void {
    this.socket = socket;
  }

  use(middleware: AnyChatMiddleware): void {
    this.middlewares.push(middleware);
  }

  #handleError(err: unknown, args?: unknown[]): void {
    if (this.errorMiddlewares.length === 0) {
      void logError({}, 'ChatMiddlewareSystem, ERROR on handleError: 0 ErrorMiddleware', err);
    }
    try {
      // The cast gives up the types of the steps, as in execute
      const errorMiddlewaresWithSocket = this.errorMiddlewares.map(
        (middleware) => middleware(this.socket, this.conversation) as Layer,
      );
      const chainedErrorMiddleware = compose(
        errorMiddlewaresWithSocket,
        this.#onErrorInErrorMiddleware.bind(this),
      )(() => {
        // the end of the error chain: nothing left to do
      });
      void chainedErrorMiddleware(err, args);
    } catch (errorInMiddleware) {
      this.#onErrorInErrorMiddleware(errorInMiddleware);
    }
  }

  #onErrorInErrorMiddleware(err: unknown, args?: unknown[]): void {
    void logError({}, 'ChatMiddlewareSystem: ERROR on ErrorMiddleware:', err, args);
  }
}

export default ChatMiddlewareSystem;

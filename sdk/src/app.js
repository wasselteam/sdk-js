import { HttpError, Request, Response, errorResponse } from './http.js';

function normalizeResponse(value) {
  if (value instanceof Response) return value;
  if (
    value !== null &&
    typeof value === 'object' &&
    Number.isInteger(value.status) &&
    typeof value.contentType === 'string' &&
    typeof value.body === 'string'
  ) {
    return new Response(value.body, {
      status: value.status,
      contentType: value.contentType,
    });
  }
  throw new TypeError('Route handler must return a Response or response record');
}

/**
 * Minimal exact-path router with JavaScript-style method helpers.
 */
export class App {
  #routes = new Map();

  /**
   * @param {{ database?: object }} [options]
   */
  constructor({ database = null } = {}) {
    this.database = database;
    this.onError = null;
  }

  /**
   * @param {string} method
   * @param {string} path
   * @param {(request: Request, context: { app: App, database: any }) => Response | { status: number, contentType: string, body: string }} handler
   * @returns {this}
   */
  route(method, path, handler) {
    if (typeof method !== 'string' || method.length === 0) {
      throw new TypeError('Route method must be a non-empty string');
    }
    if (typeof path !== 'string' || !path.startsWith('/') || path.includes('?')) {
      throw new TypeError('Route path must start with "/" and must not contain a query string');
    }
    if (typeof handler !== 'function') {
      throw new TypeError('Route handler must be a function');
    }

    const upperMethod = method.toUpperCase();
    let methods = this.#routes.get(path);
    if (methods === undefined) {
      methods = new Map();
      this.#routes.set(path, methods);
    }
    methods.set(upperMethod, handler);
    return this;
  }

  get(path, handler) {
    return this.route('GET', path, handler);
  }

  post(path, handler) {
    return this.route('POST', path, handler);
  }

  put(path, handler) {
    return this.route('PUT', path, handler);
  }

  patch(path, handler) {
    return this.route('PATCH', path, handler);
  }

  delete(path, handler) {
    return this.route('DELETE', path, handler);
  }

  head(path, handler) {
    return this.route('HEAD', path, handler);
  }

  options(path, handler) {
    return this.route('OPTIONS', path, handler);
  }

  /**
   * Dispatch a Fetch-like Request to a route.
   *
   * @param {Request | { method?: string, path?: string, body?: string }} request
   * @returns {Response}
   */
  fetch(request) {
    const req = request instanceof Request ? request : new Request(request);
    const methods = this.#routes.get(req.path);
    if (methods === undefined) {
      return errorResponse(404, 'Not Found');
    }

    const handler = methods.get(req.method);
    if (handler === undefined) {
      return errorResponse(405, 'Method Not Allowed');
    }

    const context = { app: this, database: this.database };
    try {
      return normalizeResponse(handler(req, context));
    } catch (error) {
      if (error instanceof HttpError) {
        return errorResponse(error.status, error.message);
      }
      if (typeof this.onError === 'function') {
        try {
          return normalizeResponse(this.onError(error, req));
        } catch {
          // Fall through to the generic 500 response.
        }
      }
      return errorResponse(500, 'Internal Server Error');
    }
  }

  /**
   * Handle a call from the low-level application guest ABI.
   *
   * @param {string} method
   * @param {string} path
   * @param {string} body
   * @returns {{ status: number, contentType: string, body: string }}
   */
  handle(method, path, body) {
    return this.fetch(new Request({ method, path, body })).toGuest();
  }

  /**
   * Return an object suitable for `export const application = ...`.
   */
  toGuestApplication() {
    return {
      handle: (method, path, body) => this.handle(method, path, body),
    };
  }
}

/**
 * @param {{ database?: object, onError?: Function }} [options]
 * @returns {App}
 */
export function createApp(options = {}) {
  const app = new App(options);
  if (options.onError !== undefined) {
    if (typeof options.onError !== 'function') {
      throw new TypeError('onError must be a function');
    }
    app.onError = options.onError;
  }
  return app;
}

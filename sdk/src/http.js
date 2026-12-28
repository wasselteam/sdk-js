/**
 * Fetch-inspired HTTP primitives for the Wassel guest transport.
 *
 * The guest ABI only carries method, path and body on the request and
 * status, content-type and body on the response, so these types stay
 * deliberately small while keeping familiar JavaScript names and semantics.
 */

export class HttpError extends Error {
  /**
   * @param {number} status HTTP status code (400-599)
   * @param {string} [message]
   * @param {ErrorOptions} [options]
   */
  constructor(status, message = 'HTTP error', options) {
    if (!Number.isInteger(status) || status < 400 || status > 599) {
      throw new RangeError('HttpError status must be an integer between 400 and 599');
    }
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}

export class Request {
  #body;

  /**
   * @param {object} init
   * @param {string} [init.method]
   * @param {string} [init.path] request target, optionally including a query string
   * @param {string} [init.body]
   */
  constructor({ method = 'GET', path = '/', body = '' } = {}) {
    if (typeof method !== 'string' || method.length === 0) {
      throw new TypeError('Request method must be a non-empty string');
    }
    if (typeof path !== 'string') {
      throw new TypeError('Request path must be a string');
    }
    if (typeof body !== 'string') {
      throw new TypeError('Request body must be a string');
    }

    this.method = method.toUpperCase();
    const queryIndex = path.indexOf('?');
    this.path = queryIndex === -1 ? path : path.slice(0, queryIndex);
    this.queryString = queryIndex === -1 ? '' : path.slice(queryIndex + 1);
    this.#body = body;
  }

  /** @returns {string} */
  get body() {
    return this.#body;
  }

  /** @returns {URLSearchParams} */
  get query() {
    return new URLSearchParams(this.queryString);
  }

  /** @returns {string} */
  text() {
    return this.#body;
  }

  /**
   * Parse the request body as JSON.
   * Invalid JSON is reported as an HTTP 400 error.
   * @returns {unknown}
   */
  json() {
    try {
      return JSON.parse(this.#body);
    } catch (cause) {
      throw new HttpError(400, 'Invalid JSON body', { cause });
    }
  }
}

export class Response {
  /**
   * @param {string} [body]
   * @param {object} [init]
   * @param {number} [init.status]
   * @param {string} [init.contentType]
   */
  constructor(body = '', { status = 200, contentType = 'text/plain; charset=utf-8' } = {}) {
    if (typeof body !== 'string') {
      throw new TypeError('Response body must be a string');
    }
    if (!Number.isInteger(status) || status < 100 || status > 599) {
      throw new RangeError('Response status must be an integer between 100 and 599');
    }
    if (typeof contentType !== 'string' || contentType.length === 0) {
      throw new TypeError('Response contentType must be a non-empty string');
    }

    this.status = status;
    this.contentType = contentType;
    this.body = body;
  }

  /** @returns {{ status: number, contentType: string, body: string }} */
  toGuest() {
    return {
      status: this.status,
      contentType: this.contentType,
      body: this.body,
    };
  }
}

/**
 * @param {unknown} value
 * @param {{ status?: number }} [init]
 * @returns {Response}
 */
export function json(value, init = {}) {
  const serialized = JSON.stringify(value);
  return new Response(serialized === undefined ? 'null' : serialized, {
    ...init,
    contentType: 'application/json',
  });
}

/**
 * @param {string} body
 * @param {{ status?: number }} [init]
 * @returns {Response}
 */
export function html(body, init = {}) {
  return new Response(body, {
    ...init,
    contentType: 'text/html; charset=utf-8',
  });
}

/**
 * @param {string} body
 * @param {{ status?: number }} [init]
 * @returns {Response}
 */
export function text(body, init = {}) {
  return new Response(body, {
    ...init,
    contentType: 'text/plain; charset=utf-8',
  });
}

/**
 * @param {number} status
 * @param {string} message
 * @returns {Response}
 */
export function errorResponse(status, message) {
  return json({ error: message }, { status });
}

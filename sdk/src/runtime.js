import { query as witQuery } from 'wassel:database/sql@0.1.0';
import { createDatabase } from './database.js';

/** Shared database client backed by the component's SQL import. */
export const database = createDatabase(witQuery);

/**
 * Adapt an App (or any object with handle(method, path, body)) to the guest
 * world's exported application interface.
 *
 * @param {object} app
 * @returns {{ handle: (method: string, path: string, body: string) => { status: number, contentType: string, body: string } }}
 */
export function createGuestApplication(app) {
  if (app !== null && typeof app === 'object') {
    if (typeof app.toGuestApplication === 'function') {
      return app.toGuestApplication();
    }
    if (typeof app.handle === 'function') {
      return {
        handle: (method, path, body) => app.handle(method, path, body),
      };
    }
  }
  throw new TypeError('createGuestApplication expects an App or an object with a handle() method');
}

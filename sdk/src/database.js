/**
 * JavaScript wrapper around the wassel:database/sql WIT import.
 */

export class DatabaseError extends Error {
  /**
   * @param {string} message
   * @param {ErrorOptions} [options]
   */
  constructor(message, options) {
    super(message, options);
    this.name = 'DatabaseError';
  }
}

export class SqlDatabase {
  #query;

  /**
   * @param {(statement: string, params: string[]) => Array<Array<string | null | undefined>>} query
   */
  constructor(query) {
    if (typeof query !== 'function') {
      throw new TypeError('SqlDatabase expects a query(statement, params) function');
    }
    this.#query = query;
  }

  /**
   * Execute one SQL statement with positional text parameters.
   * SQL NULL values are normalized to JavaScript null.
   *
   * @param {string} statement
   * @param {Array<string | number | bigint>} [params]
   * @returns {Array<Array<string | null>>}
   */
  query(statement, params = []) {
    if (typeof statement !== 'string' || statement.trim().length === 0) {
      throw new TypeError('SQL statement must be a non-empty string');
    }
    if (!Array.isArray(params)) {
      throw new TypeError('SQL params must be an array');
    }

    const encodedParams = params.map((value, index) => {
      if (typeof value === 'string') return value;
      if (typeof value === 'number' && Number.isFinite(value)) return String(value);
      if (typeof value === 'bigint') return value.toString();
      throw new TypeError(`SQL params[${index}] must be a string, finite number, or bigint`);
    });

    let rows;
    try {
      rows = this.#query(statement, encodedParams);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      throw new DatabaseError(message, { cause });
    }

    if (!Array.isArray(rows)) {
      throw new DatabaseError('SQL interface returned a non-array result');
    }

    return rows.map((row, rowIndex) => {
      if (!Array.isArray(row)) {
        throw new DatabaseError(`SQL interface returned a non-array row at index ${rowIndex}`);
      }
      return row.map((value) => (value === null || value === undefined ? null : String(value)));
    });
  }

  /**
   * Execute a statement and return its first row, or null when no row exists.
   *
   * @param {string} statement
   * @param {Array<string | number | bigint>} [params]
   * @returns {Array<string | null> | null}
   */
  queryOne(statement, params = []) {
    const rows = this.query(statement, params);
    return rows.length === 0 ? null : rows[0];
  }
}

/**
 * @param {(statement: string, params: string[]) => Array<Array<string | null | undefined>>} query
 * @returns {SqlDatabase}
 */
export function createDatabase(query) {
  return new SqlDatabase(query);
}

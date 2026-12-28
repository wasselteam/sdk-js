import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HttpError,
  Request,
  Response,
  createApp,
  createDatabase,
  DatabaseError,
  escapeHtml,
  html,
  json,
} from '../src/index.js';

test('router dispatches exact paths and ignores query strings', () => {
  const app = createApp();
  app.get('/hello', () => json({ hello: 'world' }));
  app.get('/page', () => html('<p>ok</p>'));

  assert.deepEqual(app.handle('GET', '/hello?x=1', ''), {
    status: 200,
    contentType: 'application/json',
    body: '{"hello":"world"}',
  });
  assert.deepEqual(app.handle('GET', '/page?ignored=yes', ''), {
    status: 200,
    contentType: 'text/html; charset=utf-8',
    body: '<p>ok</p>',
  });
});

test('router returns 404 and 405 for unknown path and method', () => {
  const app = createApp();
  app.get('/item', () => json({}));

  assert.equal(app.handle('GET', '/missing', '').status, 404);
  assert.equal(app.handle('POST', '/item', '').status, 405);
});

test('router maps HttpError and invalid JSON to 400 and unexpected errors to 500', () => {
  const app = createApp();
  app.put('/item', (request) => {
    const body = request.json();
    if (body.value !== 1) throw new HttpError(400, 'bad value');
    return json(body);
  });
  app.get('/boom', () => {
    throw new Error('secret');
  });

  const badJson = app.handle('PUT', '/item', '{');
  assert.equal(badJson.status, 400);
  assert.deepEqual(JSON.parse(badJson.body), { error: 'Invalid JSON body' });

  const badValue = app.handle('PUT', '/item', '{"value":2}');
  assert.equal(badValue.status, 400);
  assert.deepEqual(JSON.parse(badValue.body), { error: 'bad value' });

  const boom = app.handle('GET', '/boom', '');
  assert.equal(boom.status, 500);
  assert.deepEqual(JSON.parse(boom.body), { error: 'Internal Server Error' });
});

test('Request exposes query and Response converts to guest record', () => {
  const request = new Request({ method: 'get', path: '/item?a=1&b=2', body: 'x' });
  assert.equal(request.method, 'GET');
  assert.equal(request.path, '/item');
  assert.equal(request.query.get('a'), '1');
  assert.equal(request.text(), 'x');

  const response = new Response('ok', { status: 201, contentType: 'text/plain' });
  assert.deepEqual(response.toGuest(), {
    status: 201,
    contentType: 'text/plain',
    body: 'ok',
  });
});

test('database wrapper encodes params, normalizes NULL, and wraps errors', () => {
  let seen;
  const db = createDatabase((statement, params) => {
    seen = { statement, params };
    return [[1, 'Tea & Coffee', undefined], [null, 'x', null]];
  });

  const rows = db.query('SELECT id, name, value FROM article_item WHERE id = $1', [1]);
  assert.deepEqual(seen, {
    statement: 'SELECT id, name, value FROM article_item WHERE id = $1',
    params: ['1'],
  });
  assert.deepEqual(rows, [
    ['1', 'Tea & Coffee', null],
    [null, 'x', null],
  ]);
  assert.deepEqual(db.queryOne('SELECT 1'), ['1', 'Tea & Coffee', null]);
  assert.equal(createDatabase(() => []).queryOne('SELECT 1'), null);

  const broken = createDatabase(() => {
    throw new Error('connection refused');
  });
  assert.throws(() => broken.query('SELECT 1'), (error) => {
    assert.ok(error instanceof DatabaseError);
    assert.match(error.message, /connection refused/);
    return true;
  });
});

test('escapeHtml escapes text-context characters', () => {
  assert.equal(escapeHtml('Tea & <Coffee>'), 'Tea &amp; &lt;Coffee&gt;');
});

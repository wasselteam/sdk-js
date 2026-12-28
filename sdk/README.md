# Wassel JS SDK

Small ESM SDK for writing Wassel guest plugins in JavaScript. It wraps the
`wassel:database/sql@0.1.0` import and the guest `application` export in
Fetch-inspired primitives:

```js
import { createApp, json, html, escapeHtml } from './sdk/src/index.js';
import { database, createGuestApplication } from './sdk/src/runtime.js';

const app = createApp({ database });

app.get('/hello', () => json({ hello: 'world' }));
app.get('/page', (_request, { database }) => {
  const [row] = database.query('SELECT id, name, value FROM article_item WHERE id = 1');
  return html(`<h1>${escapeHtml(row[1])}</h1>`);
});

export const application = createGuestApplication(app);
```

Handlers are synchronous, matching the synchronous guest ABI. The router
matches exact paths after stripping query strings. Returning or throwing an
`HttpError` (or using `request.json()` with an invalid body) produces the
corresponding error status, while unexpected errors produce HTTP 500.

`runtime.js` is the only module that imports a WIT interface; import the SDK
through a build staging directory when componentizing with ComponentizeJS.

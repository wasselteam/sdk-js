# JavaScript SDK for Wassel WebAssembly plugins

Guest bindings for [Wassel](https://github.com/wasselteam/wassel).

The [ES module package](sdk/README.md) provides a router, JSON and HTML
responses, and parameterized SQL queries. Run `npm test --prefix sdk` with
Node.js 20 or later. No npm publication is required.

To build a component, put your `app.js` alongside `sdk/` and use the imports
in the package example. Check out the `article` branch of
[sdk-rust](https://github.com/wasselteam/sdk-rust) alongside this repository
for the WIT world and WASI HTTP 0.3 transport. With Rust, the
`wasm32-unknown-unknown` target and `wasm-tools` on PATH:

```sh
npm install --no-save @bytecodealliance/componentize-js@0.21.0
node --input-type=module <<'JS'
import { componentize } from '@bytecodealliance/componentize-js';
import { writeFile } from 'node:fs/promises';
const { component } = await componentize({
  sourcePath: `${process.cwd()}/app.js`,
  witPath: '../sdk-rust/p3/guest-wit',
  worldName: 'guest',
  disableFeatures: ['stdio', 'random', 'clocks', 'http', 'fetch-event'],
});
await writeFile('guest.wasm', component);
JS
../sdk-rust/p3/link.sh guest.wasm app.wasm
wasm-tools component wit app.wasm
```

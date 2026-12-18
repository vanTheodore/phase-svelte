/** Generates gitignored wasm glue stubs so the React dev server's module
 *  graph resolves without a Rust toolchain (see client/src/wasm/*.js). */
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "../..");
const src = fs.readFileSync(path.join(root, "client/src/adapter/engine-worker.ts"), "utf8");
const m = src.match(/import init, \{([\s\S]*?)\} from "@wasm\/engine";/);
if (!m) {
  console.error("import block not found");
  process.exit(1);
}
const names = m[1]
  .split(",")
  .map((s) => s.trim())
  .filter((s) => s && !s.startsWith("type "));
console.log("names:", names.length);

const header = [
  "/**",
  " * Sandbox stub for the wasm-bindgen glue (engine_wasm.js).",
  " *",
  " * The real file is produced by scripts/build-wasm.sh and is gitignored",
  " * (client/src/wasm/*.js). This sandbox has no Rust toolchain and the CI",
  " * artifact CDN is unreachable, so the menu's module graph only needs this",
  " * file to RESOLVE; any actual engine call fails loudly.",
  " */",
  "const stub = (name) => () => {",
  "  throw new Error(",
  '    `engine_wasm stub: ${name}() called — WASM engine not built in this sandbox (run scripts/build-wasm.sh)`,',
  "  );",
  "};",
  "",
  "export default async function init() {",
  "  // No-op: lets the app boot to the menu. Game start fails at first call.",
  "}",
  "",
].join("\n");

const body = names.map((n) => `export const ${n} = stub("${n}");`).join("\n");
fs.writeFileSync(path.join(root, "client/src/wasm/engine_wasm.js"), header + body + "\n");
fs.writeFileSync(
  path.join(root, "client/src/wasm/draft_wasm.js"),
  [
    "/**",
    " * Sandbox stub for the wasm-bindgen draft glue (draft_wasm.js) — see",
    " * engine_wasm.js. Only module resolution matters for the menu graph.",
    " */",
    "export default async function init() {}",
    "",
  ].join("\n"),
);
console.log("stubs written");

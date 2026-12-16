import { readFileSync } from "node:fs";
import path from "node:path";
import { loadEnv, type Plugin } from "vite";
import { resolveMultiplayerServerUrls } from "./src/config/multiplayerServerUrls";
import { resolveTurnCredentialsUrl } from "./src/config/turnCredentials";
import { localeArtShardFamilies, printingsShardFamilyWidth, type LocaleArtShardFamilies } from "./src/services/printingsShard";

// wasm-bindgen emits `import * as importN from "env"` for WASM host-environment
// imports (LLVM intrinsics). These are provided at instantiation time by the JS
// glue code and are never loaded as ES modules. Resolve them to an empty shim
// so Vite's import analysis doesn't error on the bare "env" specifier.
export function wasmEnvShim(): Plugin {
  const VIRTUAL_ID = "\0wasm-env-shim";
  return {
    name: "wasm-env-shim",
    enforce: "pre",
    resolveId(id) {
      if (id === "env") return VIRTUAL_ID;
    },
    load(id) {
      if (id === VIRTUAL_ID) return "export default {};";
    },
  };
}


// wasm-bindgen's web glue defaults to `new URL("engine_wasm_bg.wasm",
// import.meta.url)`. Vite recognizes that static URL and emits the WASM asset
// even when every caller supplies an R2 URL explicitly. For external builds,
// replace only that generated fallback with the build-time URL so Rollup has no
// local engine WASM asset to emit. Without ENGINE_WASM_URL this plugin leaves
// the generated glue untouched, preserving local/self-hosted behavior.
export function externalEngineWasm(enabled = Boolean(process.env.ENGINE_WASM_URL)): Plugin {
  const engineGlue = path.resolve(__dirname, "src/wasm/engine_wasm.js");
  const bundledWasmUrl = "new URL('engine_wasm_bg.wasm', import.meta.url)";
  return {
    name: "external-engine-wasm",
    apply: "build",
    transform(code, id) {
      if (!enabled || id !== engineGlue) return;
      if (!code.includes(bundledWasmUrl)) {
        this.error(
          "engine_wasm.js no longer contains the expected wasm-bindgen fallback URL",
        );
      }
      return {
        code: code.replace(bundledWasmUrl, "__ENGINE_WASM_URL__"),
        map: null,
      };
    },
  };
}

function workspaceVersion(): string {
  try {
    const toml = readFileSync(path.resolve(__dirname, "../Cargo.toml"), "utf-8");
    const match = toml.match(/^version\s*=\s*"([^"]+)"/m);
    return match?.[1] ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

/**
 * Prefix width of the per-oracle printings shard family: the partition of
 * `scryfall-printings.json` by the lowercase prefix of each oracle id that
 * `scripts/gen-scryfall-printings.sh` emits beside the full catalog. The
 * family's `scryfall-printings-shard-<prefix>.json` entries in data-files.json
 * are the one declaration of this width; the generator reads it from there too.
 * Fails closed unless the family lists every lowercase hex prefix of one width
 * exactly once (see `printingsShardFamilyWidth`).
 */
function printingsShardPrefixWidth(manifest: readonly string[]): number {
  const width = printingsShardFamilyWidth(manifest);
  if (width === null) {
    throw new Error(
      "data-files.json must list scryfall-printings-shard-<prefix>.json for every lowercase hex prefix of one width",
    );
  }
  return width;
}

/**
 * The per-locale card-art shard families (`scryfall-images.v2.<lng>.shard-<prefix>.json`,
 * projected from each locale's whole map by `scripts/gen-scryfall-locale-images.sh`)
 * as data-files.json declares them: their locales and their one prefix width.
 * Fails closed unless every listed locale's family is complete at one shared
 * width (see `localeArtShardFamilies`).
 */
export function localeArtShards(manifest: readonly string[]): LocaleArtShardFamilies {
  const families = localeArtShardFamilies(manifest);
  if (families === null) {
    throw new Error(
      "data-files.json must list scryfall-images.v2.<lng>.shard-<prefix>.json for every lowercase hex prefix of one width, the same width for every locale",
    );
  }
  return families;
}


// Single source of truth: ../data-files.json lists every shared JSON the
// frontend fetches at runtime. Generate one `__<NAME>_URL__` define per
// filename so adding a new file is one line in data-files.json + one line
// in vite-env.d.ts. The same manifest drives the upload + verify loops in
// .github/workflows/{deploy,release}.yml — see those files.
//
// Resolution: at deploy time, set DATA_BASE_URL to the R2 prefix; defines
// resolve to `${BASE}/<filename>`. Local dev with no env defaults to
// site-root paths.
export function dataFilesManifest(): string[] {
  return JSON.parse(readFileSync(path.resolve(__dirname, "../data-files.json"), "utf-8")) as string[];
}

// `__CARD_DATA_URL__` is NOT manifest-driven — the WASM bundle is pinned to
// a content-addressed `card-data-<hash>.json` URL via CARD_DATA_URL at build
// time (see release.yml / deploy.yml). That hashed file lives on R2 only;
// uploading an additional non-hashed `card-data.json` to R2 would be dead
// weight since no frontend code fetches it. Local dev falls back to the
// public/ copy served at `/card-data.json` (also used by Tauri bundles and
// phase-server via `data/card-data.json`).
export function dataFileDefines(
  mode: string,
  buildHash: string,
  manifest: readonly string[],
  localeArt: LocaleArtShardFamilies,
): Record<string, string> {
  // Bridge a gitignored repo-root .env into build-time defines for local dev.
  // Vite does not auto-populate process.env from .env files, so without this the
  // __SUPABASE_*__ tokens would never resolve from a .env. CI/deploy sets these
  // as real env vars, which take precedence over any .env entry.
  const fileEnv = loadEnv(mode, path.resolve(__dirname, ".."), "");
  const envVar = (name: string): string =>
    process.env[name] ?? fileEnv[name] ?? "";
  const base = process.env.DATA_BASE_URL || "";
  const multiplayerServers = resolveMultiplayerServerUrls(envVar);
  const defines: Record<string, string> = {
    __APP_VERSION__: JSON.stringify(workspaceVersion()),
    __BUILD_HASH__: JSON.stringify(buildHash),
    // Preview deployment stamps this with the fingerprint of its signed native
    // engine artifact. Local and release builds intentionally compile it as
    // `undefined`, which keeps preview native routing on the WASM fallback.
    __ENGINE_FINGERPRINT__: process.env.ENGINE_FINGERPRINT
      ? JSON.stringify(process.env.ENGINE_FINGERPRINT)
      : "undefined",
    // Release/staging builds pin the engine binary to an immutable R2 object.
    // Keep the local bundled WASM fallback when this is unset (dev, Tauri, and
    // self-hosted builds).
    __ENGINE_WASM_URL__: process.env.ENGINE_WASM_URL
      ? JSON.stringify(process.env.ENGINE_WASM_URL)
      : "undefined",
    __AUDIO_BASE_URL__: JSON.stringify(process.env.AUDIO_BASE_URL || ""),
    __GIT_REPO_URL__: JSON.stringify("https://github.com/phase-rs/phase"),
    __PREVIEW_SITE_URL__: JSON.stringify("https://preview.phase-rs.dev"),
    __RELEASE_SITE_URL__: JSON.stringify("https://phase-rs.dev"),
    // Channel-scoped official lobby (deploy.yml points preview at its own
    // broker). DEFAULT falls back to the RESOLVED official value, not the
    // hardcoded constant — chaining to the constant would leave DEFAULT on
    // production while OFFICIAL moved to preview, and serverDetection.ts keys
    // "is this a self-hosted build?" off DEFAULT !== OFFICIAL. That mismatch
    // would prepend a bogus self-hosted preset holding the production URL and
    // make it SERVER_PRESETS[0] — i.e. the default pick would become the one
    // lobby a preview client cannot handshake with.
    __OFFICIAL_MULTIPLAYER_SERVER_URL__: JSON.stringify(multiplayerServers.official),
    __DEFAULT_MULTIPLAYER_SERVER_URL__: JSON.stringify(multiplayerServers.buildDefault),
    // Self-hosted builds may mint short-lived TURN credentials from their own
    // endpoint. Keep the official endpoint as the compatibility default.
    __TURN_CREDENTIALS_URL__: JSON.stringify(
      resolveTurnCredentialsUrl(process.env.TURN_CREDENTIALS_URL),
    ),
    // True only for tagged production releases (release.yml sets RELEASE_BUILD).
    // The staging deploy (deploy.yml) is also a production Vite build, so we
    // cannot key off import.meta.env.PROD — that would surface the "try the
    // preview" link on the preview site itself. dev + staging → false (hidden);
    // tagged release → true (shown).
    __IS_RELEASE_BUILD__: JSON.stringify(process.env.RELEASE_BUILD === "true"),
    // True only for the preview deploy (deploy.yml stamps ENGINE_FINGERPRINT;
    // PREVIEW_BUILD is also accepted as an explicit override). Gates showing
    // the commit hash next to the version in the UI.
    __IS_PREVIEW_BUILD__: JSON.stringify(
      process.env.PREVIEW_BUILD === "true" || Boolean(process.env.ENGINE_FINGERPRINT),
    ),
    // Supabase cloud-sync config. Anon key is public by design (RLS is the
    // access control), so it ships in the bundle. Empty when unset → cloud sync
    // is disabled, leaving file backup as the only data-portability path. This
    // keeps self-hosted builds working with no Supabase account.
    __SUPABASE_URL__: JSON.stringify(envVar("SUPABASE_URL")),
    __SUPABASE_ANON_KEY__: JSON.stringify(envVar("SUPABASE_ANON_KEY")),
    // First-party telemetry ingest endpoint (lobby-worker `POST /telemetry`).
    // Empty when unset (local dev, self-hosted builds) → the telemetry module
    // compiles to a permanent no-op and nothing is ever sent anywhere.
    __TELEMETRY_URL__: JSON.stringify(process.env.TELEMETRY_URL || ""),
    __CARD_DATA_URL__: JSON.stringify(process.env.CARD_DATA_URL || "/card-data.json"),
    // Operator status message. Deliberately NOT manifest-driven: the deploy
    // workflow's upload loop reads data-files.json and (a) hard-errors when a
    // listed file was not generated into client/public/, and (b) re-uploads
    // whatever it finds on EVERY deploy — which would clobber a live status
    // message the maintainer published out of band. It is published and cleared
    // by scripts/publish-status.sh alone; no CI job ever touches the object.
    // Same explicit, non-manifest shape as __CARD_DATA_URL__ above.
    __STATUS_URL__: JSON.stringify(base ? `${base}/status.json` : "/status.json"),
    // Per-locale content-i18n sidecar URL template ({lng} replaced at runtime).
    // The sidecars are listed in data-files.json, so on deploy they are uploaded
    // to `${DATA_BASE_URL}/card-data.<lng>.json` and stripped from the Pages
    // bundle — this template must point there, mirroring the manifest files. With
    // no DATA_BASE_URL (local dev, Tauri offline) it resolves to the site-root
    // copy in public/. A missing sidecar (404) degrades to English per-field
    // (see ensureCardLocale). An explicit env override still wins.
    __CARD_DATA_LOCALE_URL_TEMPLATE__: JSON.stringify(
      process.env.CARD_DATA_LOCALE_URL_TEMPLATE ||
        (base ? `${base}/card-data.{lng}.json` : "/card-data.{lng}.json"),
    ),
    // Per-oracle locale card-art shard URL template ({lng} and {prefix}
    // replaced at runtime: the locale, then the shard key of an oracle id) and
    // the families' one prefix width. Like the printings template below it is
    // derived from the data base with no env override, so a build without
    // DATA_BASE_URL (local dev, Tauri, the manual Pages deploy) reads the
    // shards from the site root, where that build ships them.
    __SCRYFALL_IMAGES_LOCALE_SHARD_URL_TEMPLATE__: JSON.stringify(
      `${base}/scryfall-images.v2.{lng}.shard-{prefix}.json`,
    ),
    __SCRYFALL_IMAGES_LOCALE_SHARD_PREFIX_WIDTH__: JSON.stringify(localeArt.width),
    // The locales those shard families are declared for (`localeArt.locales`).
    // The client reads card art only for these. Every other language, English
    // and a UI language whose art is not published (such as `pl`), keeps
    // English art and reads nothing, so a host that answers a missing file
    // with its index page is never asked for one.
    __SCRYFALL_IMAGES_LOCALE_SHARD_LOCALES__: JSON.stringify(localeArt.locales),
    // Per-oracle printings shard URL template ({prefix} replaced at runtime by
    // the shard key of an oracle id) and the family's prefix width. The shards
    // are explicit data-files.json entries, so they share the manifest's
    // upload/verify/strip lifecycle, and the loop below still mints their
    // per-file `__SCRYFALL_PRINTINGS_SHARD_<P>_URL__` tokens like the locale
    // tokens; the client reaches the family through this template instead.
    __SCRYFALL_PRINTINGS_SHARD_URL_TEMPLATE__: JSON.stringify(
      `${base}/scryfall-printings-shard-{prefix}.json`,
    ),
    __SCRYFALL_PRINTINGS_SHARD_PREFIX_WIDTH__: JSON.stringify(printingsShardPrefixWidth(manifest)),
  };
  for (const filename of manifest) {
    // "card-names.json" → "__CARD_NAMES_URL__"; "card-data.de.json" →
    // "__CARD_DATA_DE_URL__". Collapse both "-" and "." so dotted locale
    // sidecars don't yield a dotted (member-expression) define key. The
    // content-i18n code reads these via the {lng} template above, not the
    // per-file token, but every manifest entry still gets a valid token.
    const token = `__${filename.replace(/\.json$/, "").replace(/[.-]/g, "_").toUpperCase()}_URL__`;
    defines[token] = JSON.stringify(`${base}/${filename}`);
  }
  return defines;
}


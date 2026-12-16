# Transmutation — estado de Mission I

Estado: **CP0 en curso; CP1 y CP2 no iniciados**. Este documento es un registro de trabajo, no una certificación. Árbol de referencia upstream y del fork observado el 2026-12-16: `b18faccb29ba9b68b06b830ef9fe377182a1cd34` (`main` en ambos). El commit que contiene este documento registra el avance de CP0; no modifica el motor ni las dependencias. No se ha hecho merge, deploy ni release.

## Git y seguridad operacional

El repositorio es un fork directo de `phase-rs/phase`; al inspeccionarlo solo existía `main` en el remoto. Mantener `main` como espejo y utilizar una rama permanente `svelte` como integración; ramas de trabajo cortas parten de ella y se proponen mediante PRs. Actualizar con cambios upstream revisados y tests, nunca force-push ni sobrescribir ramas. **La rama `svelte` todavía debe ser creada fuera de esta sesión**; no se puede abrir un PR hacia un destino inexistente. No sustituirla con un PR a `main`.

Los workflows heredados requieren revisión antes de habilitar Actions en el fork: `ci.yml` se dispara para push/PR a `main` y merge queue; `deploy.yml` por `workflow_run` de CI en `main` o dispatch; `release.yml` y `shell-release.yml` por tags/dispatch; existen schedules y dispatches para releases nocturnos, feeds, datos y mantenimiento. Algunos publican artefactos, datos, releases o comentarios, o usan secretos. `helm-chart.yml` acepta PRs sin filtro de rama pero con filtro de rutas. La consulta de permisos de Actions devolvió 403, por lo que **no se conoce el estado efectivo de Actions del fork**. No disparar manualmente esos workflows ni confiar solo en la ausencia de secretos como protección. Revisar también las condiciones internas antes de abrir PRs o habilitar Actions.

Tauri upstream usa `rs.phase.app`, esquema `phase`, updater oficial y bootstrap con origen predeterminado `https://phase-rs.dev` (`client/src-tauri/tauri.conf.json`, `client/bootstrap/vite.config.ts`). **No empaquetar ni instalar el fork con esa configuración**: primero separar identificador, esquema, almacenamiento, actualización, cachés, servicios y bootstrap; el frontend del fork debe ser explícito y local, sin fallback silencioso al oficial. No se ha modificado la configuración upstream de referencia.

## Baseline reproducible

Entorno: Linux, 3,8 GiB de RAM, Node 24.22.1 y pnpm 9.15.9 instalados temporalmente; no estaban disponibles Rust/cargo ni wasm-bindgen en PATH. `.nvmrc` fija Node 24.22.1, `client/package.json` pnpm 9.15.9 y `rust-toolchain.toml` nightly-2026-11-19 con target wasm32. No se cambió el toolchain Rust. El origen no incluye los JS/WASM generados ni `card-data.json`: requiere datos y herramientas originales. Seguir `README.md` y `scripts/build-wasm.sh` en un entorno preparado; no sustituirlos por mocks como prueba de integración.

| Comprobación | Resultado |
| --- | --- |
| `cd client && pnpm install --frozen-lockfile` | OK, 871 paquetes instalados; postinstall generó protocolos. |
| `node scripts/protocol-versions.mjs generate && node scripts/check-protocol-version.mjs` | OK. |
| `node --test scripts/protocol-versions.test.mjs scripts/engine-fingerprint.test.mjs` | 47 pruebas OK. |
| `NODE_OPTIONS=--max-old-space-size=3072 pnpm type-check` en `client` | OK. El intento secuencial con heap predeterminado terminó en OOM; dos ejecuciones simultáneas también agotaron memoria y expiraron. |
| `NODE_OPTIONS=--max-old-space-size=3072 pnpm build` | TypeScript pasó; Vite transformó 760 módulos y falló al resolver `src/wasm/draft_wasm` ausente. Es un prerrequisito ambiental, no una regresión Svelte demostrada. |
| `pnpm dev --host 0.0.0.0` | Vite arrancó y sirvió `/` y `/src/main.tsx` con HTTP 200; pretransformación falló por el draft WASM ausente. No prueba una aplicación funcional ni partida. Servidor detenido. |
| `pnpm exec vitest run src/game/__tests__/sessionCleanup.test.ts --maxWorkers=1 --coverage.enabled=false` | 17/17 OK; solo una prueba parcial explícita sin cobertura. La suite y cobertura completas quedan pendientes. Un intento de cobertura parcial concurrente expiró bajo presión de memoria. |
| `node --test client/scripts/transmutation-inventory.test.mjs` | 3 pruebas OK para el inventario añadido. |
| Browser, Chromium, motor, datos, workers, E2E, Windows | No verificados. |

CI remoto para estos cambios: **no ejecutado/verificado**. Como referencia, la API de checks de upstream para `b18facc` reportó frontend y construcción WASM satisfactorios, cinco shards de navegador exitosos y el sexto cancelado; algunos otros checks estaban omitidos. Esto no sustituye las pruebas del fork ni demuestra que toda la CI esté verde. No se ha aislado la aplicación original para que un navegador no contacte servicios externos, por lo que no se usó la carga de HTML como evidencia de funcionamiento. El gate CP0 exige WASM y datos originales, build, suite y funcionamiento real, además del análisis completo abajo pendiente. Resolver estos puntos antes de CP1.

## Dependencias y stack

Consulta del registro npm, 2026-12-16: Svelte 5.61.1; SvelteKit 3.5.3; adapter-static 4.0.1; plugin Svelte para Vite 7.3.3; Vite 8.4.4; Bun 1.4.5; TypeScript 6.0.3; Tailwind 4.3.5; Playwright 1.66.0; Tauri CLI 2.13.1; Vitest 5.1.2; Testing Library Svelte 5.4.2; Storybook Svelte Vite 11.0.6. Son versiones publicadas, **no una matriz probada**. Los peers publicados de Kit 3.5.3 incluyen Svelte `^5.57.1`, Vite `^8.0.12`, plugin `^7.0.0` y TypeScript `^6.0.0 || ^7.1.0`. TypeScript 7.0.2 estable no satisface ese peer; 7.1 aún era RC. Mantener 6.x para la prueba inicial; evaluar 7 por separado cuando el ecosistema lo soporte. Storybook se justifica al portar componentes, no es gate para instalar un cascarón.

`pnpm outdated --format json` reportó 51 entradas directas; no implica que todas necesiten actualización. El React original utiliza Vite 6.4.5, TypeScript 5.7.3 y Tailwind 4.3.0 según lockfile. Mantener su lockfile y herramientas para conservar el oráculo. React, React DOM, React Router, React i18next, plugin React, testing-library/react y Storybook React son de la interfaz original; no eliminarlos mientras coexista. Framer Motion requiere sustitución por comportamiento, no por apariencia. Zustand e i18next son reutilizables pero sus puntos de entrada actuales tienen acoplamientos a React.

`pnpm audit --json` (registro en esa fecha) reportó 1 crítico, 45 altos, 47 moderados y 6 bajos en su metadata de 1063 dependencias; son conteos de avisos, no una evaluación de explotabilidad ni una clasificación fiable de producción frente a desarrollo. Crítico: [cross-spawn 7.0.6, inyección en Windows](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), aparece por ESLint, i18next-parser y Workbox; parche `>=7.1.0`. También aparecen avisos para react-router, i18next, undici, fast-uri, brace-expansion y otros. Revisar cada ruta y superficie, alcance real y parches antes de usar Windows o distribuir; `pnpm audit --json` y `pnpm why -r <paquete>` reproducen detalles. Los overrides existentes (ver `client/package.json`) no garantizan que cubran avisos posteriores; revisarlos individualmente y probar las resoluciones. Pendiente auditoría de mantenimiento, redundancias, bundle, compatibilidad Bun/Vite, impacto y todas las rutas transitivas; **auditoría no completa**. No se cambió ninguna dependencia.

## Inventario y límites

Tras instalar dependencias: `node client/scripts/transmutation-inventory.mjs` produce resumen; `--json` incluye cada archivo TS/TSX/JS/JSX de `client/src`, imports internos de runtime y solo tipos, paquetes externos y referencias no resueltas. Usa el AST y la resolución del TypeScript original, con transitividad de imports de runtime y ciclos; incluye tests e imports dinámicos literales. Las etiquetas se solapan y son candidatos conservadores, no certificaciones: no sigue `require`, rutas dinámicas no literales, `import.meta.glob`, comportamiento en ejecución ni todos los `import()` de tipo; un import externo solo de tipo también puede marcar React. Los archivos CSS existentes no cuentan como imports TS. Los nombres de plataforma y generación son heurísticos; revisar a mano. La salida es reproducible, no un inventario semántico completo.

| Directorio | Archivos | React alcanzable | Motion alcanzable |
| --- | ---: | ---: | ---: |
| adapter | 102 | 64 | 3 |
| game | 85 | 69 | 7 |
| services | 239 | 134 | 3 |
| stores | 64 | 62 | 0 |
| viewmodel | 48 | 28 | 0 |
| animation | 52 | 24 | 21 |
| hooks | 148 | 142 | 11 |
| components | 992 | 878 | 533 |
| pages | 88 | 84 | 81 |

En total 1979 archivos analizados, sin referencias relativas no resueltas detectadas. El resultado alcanza React a través de `zustand` raíz y dependencias transitivas: por ejemplo `gameStore.ts` y `dispatch.ts` llegan a `i18n/index.ts`, que registra `react-i18next`; `wasm-adapter.ts` también alcanza el store a través de `engine-worker-client.ts` y `debugLog.ts`. No interpretar esa etiqueta como necesidad de traducir el adaptador.

Clasificación inicial para revisión: (1) candidatos sin frontera detectada, p.ej. `animation/eventNormalizer.ts`; (2) core con desacoplamiento mínimo, p.ej. i18next y stores con un núcleo vanilla y adaptadores React/Svelte; (3) hooks, componentes y páginas que dependen directamente de React, traducir conservando semántica; (4) consumidores de Framer Motion, sustituir incrementalmente; (5) `adapter/generated/` y productos de protocolos/WASM, conservar sus generadores originales; (6) adaptadores de plataforma y funciones concretas (Tauri, P2P, draft, replay, servicios), mantener separados y verificar por función. La herramienta muestra señales, **no determina automáticamente estas seis categorías**. Revisar específicamente el ciclo de vida antes de extraer nada.

## Diseño propuesto y siguientes gates

- Mantener `client/` React intacto y una futura app SvelteKit separada que consuma módulos compartidos desde su ubicación original mediante configuración de workspace/aliases explícita, sin copiar el árbol. Evitar dos runtimes Zustand/i18next por resolución duplicada; verificar con pruebas y bundle. Separar gestor, compilador, bundler y framework en cambios atribuibles, conservando el lockfile React.
- Extraer, no reescribir, el núcleo de stores a `zustand/vanilla` solo después de pruebas de contrato; conservar `getState`, `setState`, suscripción selectiva, persistencia/hidratación y sesiones. Svelte se suscribe y cancela en su ciclo de vida; React mantiene wrapper compatible. En particular preservar `gameStore`, `dispatch`, recuperación, revisión, autoridad, privacidad, undo y limpieza del `wasm-adapter`. No sustituir decisiones reales por fixtures para el gate CP2.
- Recursos i18next existentes: `en`, `es`, `fr`, `de`, `it`, `pt`, `pl`, `ja`, `zh`; separar registro de React y observar `languageChanged` con cancelación en Svelte, preservando preferencias como fuente de verdad y normalización actual. `es-419` sería un cambio futuro, no inventar catálogos.
- Mantener core de coreografía/normalización; evaluar springs, transiciones, WAAPI y CSS contra tests temporales y visuales, no simplificar eventos complejos.
- Revisar `vite.config.ts` antes de extraer comportamiento: shim `env` para WASM, URL externa, generación/watch de protocolos, `data-files.json` y validación de shards, defines de datos/configuración, recorte de fuente Mana, plugins worker, PWA/Workbox con reglas por recurso y compresión Brotli. No copiar defaults de red oficiales sin aislamiento. Build estático sin SSR ni backend JS; demostrar recursos, routing, worker, WASM, PWA y compatibilidad Tauri/Windows antes de aprobar CP1.
- CP2 debe comparar ambos clientes con igual motor/configuración/semilla: inicialización, snapshots, acciones legales, decisión real, publicación, autoridad, rechazo obsoleto y liberación. Usar pruebas originales de sesión y recuperación además de E2E diferencial con WASM real. No declarar paridad basándose en tests que usan el stub WASM de Vitest.

**Transmuter, futuro:** manifiesto revisable de correspondencias React↔Svelte y tests/contratos; diff de commits upstream + grafo inverso TS AST para localizar consumidores, pruebas y protocolos afectados; compiler Svelte para rastrear imports y dependencias nuevas; transformaciones mecánicas pequeñas con revisión y tests de equivalencia. El inventario actual es un primer sensor, no un compilador universal ni un grafo completo. No automatizar traducciones semánticas sin evidencia de patrones y oráculo diferencial.

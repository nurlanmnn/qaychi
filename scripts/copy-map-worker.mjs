// MapLibre runs its tile work in a Web Worker. The bundler doesn't ship that
// file, so we copy it to public/ and point MapLibre at it (see src/components/map/maplibre.ts).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/package.json")) + "/dist";
mkdirSync("public", { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), "public/maplibre-gl-worker.mjs");

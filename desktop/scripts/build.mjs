import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(here, "..");
const rootDir = path.resolve(desktopDir, "..");

const webDist = path.join(rootDir, "web", "dist");
if (!fs.existsSync(path.join(webDist, "index.html"))) {
  console.error("web/dist est absent : lancez d'abord `npm run build` à la racine.");
  process.exit(1);
}

// Main process of the desktop window.
await build({
  entryPoints: [path.join(desktopDir, "src", "main.ts")],
  outfile: path.join(desktopDir, "dist", "main.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
  sourcemap: false,
  logLevel: "info",
});

// Preload script: safe bridge for the folder picker and the restart button.
await build({
  entryPoints: [path.join(desktopDir, "src", "preload.ts")],
  outfile: path.join(desktopDir, "dist", "preload.cjs"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  external: ["electron"],
  sourcemap: false,
  logLevel: "info",
});

// The Express server + its dependencies in one single file.
await build({
  entryPoints: [path.join(rootDir, "server", "src", "index.ts")],
  outfile: path.join(desktopDir, "build", "server.mjs"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  sourcemap: false,
  // Express (CommonJS) calls require() for Node built-ins: provide it in the ESM bundle.
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
  logLevel: "info",
});

console.log("desktop: bundles prêts.");

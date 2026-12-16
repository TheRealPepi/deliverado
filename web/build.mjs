// Builds the public site into dist-web: the pages are written as finished HTML,
// so they can be read before (or without) loading any JavaScript, and by search
// engines. `npm run build:web`.
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const root = join(import.meta.dirname, "..");
const out = join(root, "dist-web");
// Inside the project, so that what it imports is found in node_modules.
const renderer = join(out, ".render");
const configFile = join(root, "vite.web.config.ts");

await build({ configFile });
await build({
  configFile,
  publicDir: false,
  logLevel: "warn",
  build: {
    ssr: join(root, "src/web/render.tsx"),
    outDir: renderer,
    rollupOptions: { output: { entryFileNames: "render.mjs" } },
  },
});

const { PAGES, renderHead, renderPage } = await import(
  pathToFileURL(join(renderer, "render.mjs")).href
);
const template = readFileSync(join(out, "index.html"), "utf8");
for (const mark of ["<!--head-->", "<!--page-->"]) {
  if (!template.includes(mark)) throw new Error(`web/index.html lost its ${mark}`);
}
for (const page of PAGES) {
  // As functions: a "$" in the text (the prices) would mean something to `replace`.
  const html = template
    .replace("<!--head-->", () => renderHead(page))
    .replace("<!--page-->", () => renderPage(page.path));
  writeFileSync(join(out, page.file), html);
  console.log(`${page.path} → ${page.file}`);
}
rmSync(renderer, { recursive: true });

// The site must not carry the app's backend or its sign-in.
for (const name of readdirSync(join(out, "assets"))) {
  if (!name.endsWith(".js")) continue;
  if (/__convexAuth|ConvexReactClient/.test(readFileSync(join(out, "assets", name), "utf8"))) {
    throw new Error(`${name} includes Convex: something in src/web imports the app.`);
  }
}

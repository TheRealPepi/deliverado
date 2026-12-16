import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The public site (deliverado.com). The app has its own: vite.config.ts.
// `npm run dev:web` to work on it; web/build.mjs builds it.
export default defineConfig({
  root: "web",
  // Nothing of the app's environment (its keys) belongs in the public site.
  envPrefix: "VITE_WEB_",
  plugins: [react()],
  build: { outDir: "../dist-web", emptyOutDir: true },
});

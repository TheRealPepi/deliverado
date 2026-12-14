import { defineConfig } from "@vite-pwa/assets-generator/config";

// Generates the PWA / home-screen icons from public/app-icon.svg:
//   npx pwa-assets-generator
// app-icon.svg is the brand mark (brand/deliverado-mark.svg) on a full-bleed
// square; `background` must match its fill so the padded icons are seamless.
const background = "#02664C";

export default defineConfig({
  headLinkOptions: { preset: "2023" },
  preset: {
    transparent: { sizes: [64, 192, 512], favicons: [[48, "favicon.ico"]], padding: 0 },
    maskable: { sizes: [512], padding: 0.2, resizeOptions: { background } },
    apple: { sizes: [180], padding: 0.1, resizeOptions: { background } },
  },
  images: ["public/app-icon.svg"],
});

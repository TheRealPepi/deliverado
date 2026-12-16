// Bundled (not Google Fonts), like the app's.
import "@fontsource-variable/inter";
// Global styles first so component CSS modules can override them.
import "../styles/global.css";

import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { isStandalone } from "../lib/standalone";
import { PublicSite } from "./PublicSite";

const root = document.getElementById("root")!;
const site = (
  <StrictMode>
    <BrowserRouter>
      <PublicSite />
    </BrowserRouter>
  </StrictMode>
);

if (isStandalone()) {
  // The app, installed when it lived at this address: it isn't here any more.
  void import("./oldApp").then((m) => m.leaveOldApp(root));
} else if (root.firstElementChild) {
  hydrateRoot(root, site);
} else {
  // `npm run dev:web`, which doesn't write the pages first.
  createRoot(root).render(site);
}

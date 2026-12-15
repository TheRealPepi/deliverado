// Bundled (not Google Fonts) so the app looks the same offline.
import "@fontsource-variable/inter";
// Global styles first so component CSS modules can override them.
import "./styles/global.css";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import App from "./App";
import { PrivacyPage } from "./pages/public/PrivacyPage";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexAuthProvider client={convex}>
      <BrowserRouter>
        <Routes>
          {/* Public: opens the same signed in or not, without waiting for the session. */}
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/*" element={<App />} />
        </Routes>
      </BrowserRouter>
    </ConvexAuthProvider>
  </StrictMode>,
);

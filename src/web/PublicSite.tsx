import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { LandingPage } from "../pages/public/LandingPage";
import { PrivacyPage } from "../pages/public/PrivacyPage";
import { TermsPage } from "../pages/public/TermsPage";
import { pageAt } from "./pages";

/** The public site: the same at build, when its pages are written, and in the browser. */
export function PublicSite() {
  const { pathname } = useLocation();
  // Each file comes with its title; this is for going from one page to another.
  useEffect(() => {
    const page = pageAt(pathname);
    if (page) document.title = page.title;
  }, [pathname]);

  return (
    <Routes>
      <Route path="/privacidad" element={<PrivacyPage />} />
      <Route path="/terminos" element={<TermsPage />} />
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}

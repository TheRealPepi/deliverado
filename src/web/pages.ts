import { PUBLIC_URL } from "../../convex/lib/origins";
import { APP_NAME } from "../lib/brand";

export type Page = {
  path: string;
  /** The file it is written to. Netlify serves `privacidad.html` at `/privacidad`. */
  file: string;
  /** The browser tab's title, and what a search shows. */
  title: string;
  description: string;
  /** What a shared link shows (WhatsApp, Facebook), if not the two above. */
  share?: { title: string; description: string };
};

/** The public site's pages: what `web/build.mjs` writes. Their content is in `PublicSite`. */
export const PAGES: Page[] = [
  {
    path: "/",
    file: "index.html",
    title: `${APP_NAME} · Comprueba cada entrega con fotos, firma y ubicación`,
    description:
      "Comprueba cada entrega con fotos, firma y ubicación, y cobra a tiempo sin perseguir a nadie. Deliverado: entregado, firmado y cobrado.",
    share: {
      title: `¿Tu cliente dice “no me llegó”? · ${APP_NAME}`,
      description:
        "Comprueba cada entrega con fotos, firma y ubicación. Y cobra a tiempo, sin perseguir a nadie.",
    },
  },
  {
    path: "/privacidad",
    file: "privacidad.html",
    title: `Privacidad · ${APP_NAME}`,
    description: `Qué datos guarda ${APP_NAME}, dónde, quién los ve y cómo se protegen.`,
  },
  {
    path: "/terminos",
    file: "terminos.html",
    title: `Términos y condiciones · ${APP_NAME}`,
    description: `Los términos del acuerdo entre ${APP_NAME} y la empresa que usa el servicio.`,
  },
];

/** The page at an address, with or without a final slash. */
export const pageAt = (pathname: string): Page | undefined =>
  PAGES.find((p) => p.path === (pathname.replace(/\/+$/, "") || "/"));

/** A page's address, as search engines should know it. */
export const pageUrl = (page: Page) => PUBLIC_URL + page.path;

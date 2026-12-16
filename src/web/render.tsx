import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { PUBLIC_URL } from "../../convex/lib/origins";
import { APP_NAME } from "../lib/brand";
import { pageUrl, type Page } from "./pages";
import { PublicSite } from "./PublicSite";

// What web/build.mjs writes the pages with. It only runs at build.

export { PAGES } from "./pages";

/** A page's content, which the browser then takes over (`main.tsx`). */
export const renderPage = (path: string): string =>
  renderToString(
    <StaticRouter location={path}>
      <PublicSite />
    </StaticRouter>,
  );

/** A page's title, description and what a link to it shows when it is shared. */
export function renderHead(page: Page): string {
  const { title, description } = page.share ?? page;
  return renderToStaticMarkup(
    <>
      <title>{page.title}</title>
      <meta name="description" content={page.description} />
      <link rel="canonical" href={pageUrl(page)} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={APP_NAME} />
      <meta property="og:locale" content="es_MX" />
      <meta property="og:url" content={pageUrl(page)} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={`${PUBLIC_URL}/og-image.png`} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
    </>,
  );
}

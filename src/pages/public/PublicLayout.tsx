import { useConvexAuth } from "convex/react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { APP_URL } from "../../../convex/lib/origins";
import { CloseIcon, MenuIcon, WhatsAppIcon } from "../../components/Icons";
import { APP_NAME, APP_TAGLINE } from "../../lib/brand";
import { onLegacyHost, readPhone } from "../../lib/moved";
import { FOUNDER_OFFER, MESSAGES, WHATSAPP_DISPLAY, whatsappLink } from "./content";
import styles from "./PublicLayout.module.css";

/** The home page's sections that the header and the footer link to. */
const SECTIONS = [
  { id: "como-funciona", label: "Cómo funciona" },
  { id: "funciones", label: "Funciones" },
  { id: "precios", label: "Precios" },
  { id: "preguntas", label: "Preguntas" },
];

/** What the "sign up" buttons say: there is no form, they open WhatsApp. */
export const SIGNUP_LABEL = FOUNDER_OFFER.enabled ? "Prueba gratis" : "Solicita una demo";

/** A link that leaves the site for a WhatsApp chat with `message` written. */
export function WhatsAppLink({
  message,
  className,
  children,
  onClick,
}: {
  message: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <a
      href={whatsappLink(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={onClick}
    >
      {children}
    </a>
  );
}

/**
 * "Iniciar sesión": at the app's new address. But who signed out with something
 * still to upload on this phone has to sign in here, where it was saved.
 */
function SignInLink({ className, onClick }: { className?: string; onClick?: () => void }) {
  const [here, setHere] = useState(!onLegacyHost());
  useEffect(() => {
    if (!onLegacyHost()) return;
    readPhone().then(
      ({ deliveries, visits }) => setHere(deliveries.length + visits.length > 0),
      () => {}, // Storage unavailable: nothing can be waiting in it either.
    );
  }, []);
  return here ? (
    <Link to="/entrar" className={className} onClick={onClick}>
      Iniciar sesión
    </Link>
  ) : (
    <a href={`${APP_URL}/entrar`} className={className} onClick={onClick}>
      Iniciar sesión
    </a>
  );
}

/**
 * Where a public page opens: at the section its address names (`/#precios`),
 * or at the top. The router leaves the scroll where the page before had it,
 * so a link at the foot of one page would open the next one at its foot. Going
 * back or forward is left to the browser, which returns to where one was.
 */
function useScrollOnNavigate() {
  const { pathname, hash, key } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (hash) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document
        .getElementById(decodeURIComponent(hash.slice(1)))
        ?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    } else if (type !== "POP") {
      window.scrollTo(0, 0);
    }
    // `key` changes on every navigation, also to the section one is already at.
  }, [pathname, hash, key, type]);
}

/**
 * The header and the footer of the pages anyone can open: the home page, the
 * privacy page and the terms. Who is signed in gets a way back to the app
 * instead of the invitation to sign in or to sign up.
 */
export function PublicLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useConvexAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  useScrollOnNavigate();

  const sectionLinks = SECTIONS.map((s) => (
    <Link key={s.id} to={{ pathname: "/", hash: `#${s.id}` }} onClick={closeMenu}>
      {s.label}
    </Link>
  ));

  return (
    <div className={styles.site}>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link to="/" className={styles.brand} onClick={closeMenu}>
            <img src="/logo-mark.svg" alt="" width="712" height="290" />
            <span className={styles.brandText}>
              <span className={styles.brandName}>{APP_NAME}</span>
              <span className={styles.brandTagline}>{APP_TAGLINE}</span>
            </span>
          </Link>
          {isAuthenticated ? (
            <div className={styles.actions}>
              <Link to="/" className="btn btn-primary">
                Abrir la app
              </Link>
            </div>
          ) : (
            <>
              <nav className={styles.nav} aria-label="Secciones">
                {sectionLinks}
              </nav>
              <div className={styles.actions}>
                <SignInLink className="btn btn-ghost" onClick={closeMenu} />
                <WhatsAppLink
                  message={MESSAGES.trial}
                  className={`btn btn-primary ${styles.signup}`}
                >
                  {SIGNUP_LABEL}
                </WhatsAppLink>
                <button
                  type="button"
                  className={styles.menuButton}
                  aria-label={menuOpen ? "Cerrar el menú" : "Abrir el menú"}
                  aria-expanded={menuOpen}
                  aria-controls="menu-publico"
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  {menuOpen ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
                </button>
              </div>
            </>
          )}
        </div>
        {!isAuthenticated && (
          <nav
            id="menu-publico"
            className={styles.menu}
            aria-label="Secciones"
            hidden={!menuOpen}
          >
            {sectionLinks}
            <WhatsAppLink
              message={MESSAGES.trial}
              className="btn btn-primary btn-lg"
              onClick={closeMenu}
            >
              <WhatsAppIcon size={20} />
              {SIGNUP_LABEL}
            </WhatsAppLink>
          </nav>
        )}
      </header>

      {children}

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <div className={styles.footerBrand}>
            <div className={styles.footerName}>
              <img src="/app-icon.svg" alt="" width="36" height="36" />
              {APP_NAME}
            </div>
            <p>{APP_TAGLINE}</p>
            <p className={styles.made}>Hecha en México.</p>
          </div>
          {!isAuthenticated && (
            <div>
              <h2>Producto</h2>
              <ul>
                {sectionLinks.map((link) => (
                  <li key={link.key}>{link}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h2>Legal</h2>
            <ul>
              <li>
                <Link to="/privacidad">Privacidad y manejo de datos</Link>
              </li>
              <li>
                <Link to="/terminos">Términos y condiciones</Link>
              </li>
            </ul>
          </div>
          <div>
            <h2>Contacto</h2>
            <ul>
              <li>
                <WhatsAppLink message={MESSAGES.trial}>WhatsApp {WHATSAPP_DISPLAY}</WhatsAppLink>
              </li>
              <li>
                {isAuthenticated ? (
                  <Link to="/">Abrir la app</Link>
                ) : (
                  <SignInLink />
                )}
              </li>
            </ul>
          </div>
        </div>
        <div className={styles.copyright}>
          © {new Date().getFullYear()} {APP_NAME}
        </div>
      </footer>
    </div>
  );
}

import { useAuthActions } from "@convex-dev/auth/react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { PUBLIC_URL } from "../../../convex/lib/origins";
import { APP_NAME } from "../../lib/brand";
import { onAppHost, onLegacyHost } from "../../lib/moved";
import { isStandalone } from "../../lib/standalone";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { MESSAGES, whatsappLink } from "../public/content";
import styles from "./Login.module.css";

export function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** A link to one of the public pages, which aren't at the app's own address. */
function PublicLink({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  return onAppHost() ? (
    <a href={PUBLIC_URL + to} className={className}>
      {children}
    </a>
  ) : (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

/**
 * Where Google sends them back to: the address they are at, which may be an old
 * one with deliveries still to upload. Elsewhere (development) it is `SITE_URL`.
 */
const signInParams = () =>
  onAppHost() || onLegacyHost() ? { redirectTo: window.location.origin } : undefined;

/**
 * Sign-in (/entrar), with Google. Who has no account can't make one here: a
 * company is opened by us, so the page sends them to WhatsApp.
 */
export function LoginPage() {
  const { signIn } = useAuthActions();
  const [pending, setPending] = useState(false);
  useDocumentTitle(`Entrar · ${APP_NAME}`);

  return (
    <main className={styles.page}>
      {/* The installed app has no public home page to go back to. */}
      {!isStandalone() && (
        <PublicLink to="/" className={styles.back}>
          ← Volver al inicio
        </PublicLink>
      )}
      <div className={`card ${styles.card}`}>
        <div className={styles.logo} aria-hidden="true">
          <img src="/app-icon.svg" alt="" />
        </div>
        <h1 className={styles.title}>{APP_NAME}</h1>
        <p className={styles.subtitle}>Registro de entregas</p>
        <button
          type="button"
          className={`btn btn-ghost btn-lg ${styles.google}`}
          disabled={pending}
          onClick={() => {
            setPending(true);
            void signIn("google", signInParams()).catch(() => setPending(false));
          }}
        >
          <GoogleLogo />
          {pending ? "Abriendo Google…" : "Entrar con Google"}
        </button>
        <p className={styles.footnote}>Solo los correos autorizados pueden entrar.</p>
        <p className={styles.footnote}>
          ¿Tu empresa aún no tiene cuenta?{" "}
          <a href={whatsappLink(MESSAGES.account)} target="_blank" rel="noopener noreferrer">
            Escríbenos por WhatsApp
          </a>
        </p>
        <p className={styles.legal}>
          <PublicLink to="/privacidad">Privacidad</PublicLink>
          <span aria-hidden="true">·</span>
          <PublicLink to="/terminos">Términos</PublicLink>
        </p>
      </div>
    </main>
  );
}

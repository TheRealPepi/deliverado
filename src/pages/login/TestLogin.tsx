import { useAuthActions } from "@convex-dev/auth/react";
import { useState } from "react";
import { TEST_USERS } from "../../../convex/lib/testLogin";
import styles from "./Login.module.css";

/**
 * Sign-in as one of the test users, without Google. Only loaded by the
 * development server (see `LoginPage`), and only works against a deployment
 * that has TEST_LOGIN_SECRET: see "Entrar sin Google en desarrollo" in the README.
 */
export default function TestLogin() {
  const { signIn } = useAuthActions();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const secret = import.meta.env.VITE_TEST_LOGIN_SECRET;

  const enter = async (email: string) => {
    setPending(email);
    setError(null);
    try {
      const { signingIn } = await signIn("test", { email, secret: secret ?? "" });
      if (!signingIn) throw new Error("not signed in");
    } catch (cause) {
      console.error("Test sign-in failed", cause);
      setError(
        "No se pudo entrar. Revisa que TEST_LOGIN_SECRET (Convex) y VITE_TEST_LOGIN_SECRET (.env.local) sean iguales y que corriste testLogin:seed.",
      );
      setPending(null);
    }
  };

  return (
    <section className={styles.test} aria-labelledby="test-login-title">
      <h2 id="test-login-title" className={styles.testTitle}>
        Usuarios de prueba
      </h2>
      {secret ? (
        <div className={styles.testUsers}>
          {TEST_USERS.map((user) => (
            <button
              key={user.email}
              type="button"
              className="btn btn-ghost"
              disabled={pending !== null}
              title={user.email}
              onClick={() => void enter(user.email)}
            >
              {pending === user.email ? "Entrando…" : user.label}
            </button>
          ))}
        </div>
      ) : (
        <p className={styles.footnote}>
          Falta <code>VITE_TEST_LOGIN_SECRET</code> en <code>.env.local</code>.
        </p>
      )}
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

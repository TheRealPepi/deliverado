import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";
import { DEFAULT_COUNTRY } from "../../../convex/lib/countries";
import { CountrySelect } from "../../components/CountrySelect";
import { TimeZoneSelect } from "../../components/TimeZoneSelect";
import { APP_NAME } from "../../lib/brand";
import { errorMessage } from "../../lib/errors";
import { browserTimeZone } from "../../lib/timeZones";
import styles from "./Login.module.css";

/**
 * For someone who signed in and isn't in any company: they open their own.
 * Once it's created `users.me` says they own it and the app opens. An employee
 * whose admin hasn't added them yet lands here too, so the page tells them not to.
 */
export function CreateCompanyPage({ email }: { email: string | null }) {
  const { signOut } = useAuthActions();
  const create = useMutation(api.companies.create);
  const [name, setName] = useState("");
  const [timeZone, setTimeZone] = useState(browserTimeZone);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await create({ name, timeZone, country });
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={`card ${styles.card}`}>
        <div className={styles.logo} aria-hidden="true">
          <img src="/app-icon.svg" alt="" />
        </div>
        <h1 className={styles.title}>Crea tu empresa</h1>
        <p className={styles.subtitle}>
          Bienvenido a {APP_NAME}. Serás el dueño de la cuenta
          {email ? (
            <>
              {" "}
              con <strong>{email}</strong>
            </>
          ) : null}
          ; después podrás agregar a tu equipo.
        </p>
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label>
            <span className="label">Nombre de la empresa</span>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Como lo verán tus clientes"
              maxLength={80}
              autoFocus
            />
          </label>
          <label>
            <span className="label">Zona horaria (donde entregan)</span>
            <TimeZoneSelect value={timeZone} onChange={setTimeZone} />
          </label>
          <label>
            <span className="label">País</span>
            <CountrySelect value={country} onChange={setCountry} />
            <span className={styles.hint}>
              Los teléfonos escritos sin clave de país se toman de este país.
            </span>
          </label>
          {error && <p className="error-text">{error}</p>}
          <button
            type="submit"
            className="btn btn-primary btn-lg"
            disabled={saving || name.trim().length < 2}
          >
            {saving ? "Creando…" : "Crear empresa"}
          </button>
        </form>
        <p className={styles.footnote}>
          ¿Trabajas en una empresa que ya usa {APP_NAME}? No crees otra: pide a su administrador
          que agregue tu correo.
        </p>
        <button type="button" className={styles.link} onClick={() => void signOut()}>
          Entrar con otra cuenta
        </button>
      </div>
    </main>
  );
}

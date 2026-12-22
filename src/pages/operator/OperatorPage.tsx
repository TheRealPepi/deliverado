import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../../../convex/_generated/api";
import { DEFAULT_COUNTRY } from "../../../convex/lib/countries";
import { CountrySelect } from "../../components/CountrySelect";
import { Modal } from "../../components/Modal";
import { ReasonDialog } from "../../components/ReasonDialog";
import { CenteredSpinner } from "../../components/Spinner";
import { TimeZoneSelect } from "../../components/TimeZoneSelect";
import { APP_NAME } from "../../lib/brand";
import { errorMessage } from "../../lib/errors";
import { browserTimeZone } from "../../lib/timeZones";
import list from "../admin/ListPage.module.css";

type Company = FunctionReturnType<typeof api.support.companies>[number];

/**
 * For the operators of the platform: every company, to prepare one before its
 * owner has it and hand it over, or to enter one and give support.
 */
export function OperatorPage({
  inside,
  hasCompany,
}: {
  /** The company they are inside of already, if any. */
  inside: string | null;
  /** They are also a user of a company of their own. */
  hasCompany: boolean;
}) {
  const { signOut } = useAuthActions();
  const companies = useQuery(api.support.companies);
  const enter = useMutation(api.support.enter);
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<
    { kind: "create" } | { kind: "enter" | "handOver"; company: Company } | null
  >(null);
  const close = () => setDialog(null);

  return (
    <main className={list.page}>
      <div className={list.heading}>
        <div>
          <h1>Empresas</h1>
          <p>Operación de {APP_NAME}: prepara una empresa antes de entregarla o entra a dar soporte.</p>
        </div>
        <div className={list.headingTools}>
          {(hasCompany || inside) && (
            <Link to="/" className="btn btn-soft">
              {inside ? `Volver a ${inside}` : "Ir a mi empresa"}
            </Link>
          )}
          <button type="button" className="btn btn-ghost" onClick={() => void signOut()}>
            Cerrar sesión
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: "create" })}>
            Preparar empresa
          </button>
        </div>
      </div>

      {companies === undefined ? (
        <CenteredSpinner />
      ) : (
        <section className={`card ${list.tableCard}`}>
          <table className={list.table}>
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Dueño</th>
                <th className={list.num}>Usuarios</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {companies.map((company) => {
                const handingOver = company.handover !== null && !company.handover.error;
                return (
                  <tr key={company._id}>
                    <td>
                      <strong>{company.name}</strong>
                      <span className={list.sub}>
                        {handingOver ? "Entregando…" : company.setup ? "En preparación" : "En uso"}
                      </span>
                      {company.handover?.error && (
                        <span className="error-text">No se entregó: {company.handover.error}</span>
                      )}
                    </td>
                    <td>{company.owner ?? <span className={list.muted}>Sin dueño</span>}</td>
                    <td className={list.num}>{company.members}</td>
                    <td>
                      <div className={list.actions}>
                        {company.setup && (
                          <button
                            type="button"
                            className="btn btn-ghost"
                            disabled={handingOver}
                            onClick={() => setDialog({ kind: "handOver", company })}
                          >
                            Entregar
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-soft"
                          disabled={handingOver}
                          onClick={() => setDialog({ kind: "enter", company })}
                        >
                          Entrar
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {companies.length === 0 && (
                <tr>
                  <td colSpan={4} className={list.empty}>
                    Todavía no hay empresas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {dialog?.kind === "create" && <CreateDialog onClose={close} />}
      {dialog?.kind === "handOver" && <HandOverDialog company={dialog.company} onClose={close} />}
      {dialog?.kind === "enter" && (
        <ReasonDialog
          title={`Entrar a ${dialog.company.name}`}
          intro={
            dialog.company.setup
              ? "Está en preparación: puedes cambiar todo. La sesión dura una hora."
              : "Es una empresa en uso: entras en modo solo lectura, por una hora."
          }
          action="Entrar"
          initial={dialog.company.setup ? "Preparar la cuenta" : ""}
          onClose={close}
          onSubmit={async (reason) => {
            await enter({ companyId: dialog.company._id, reason });
            navigate("/");
          }}
        />
      )}
    </main>
  );
}

function CreateDialog({ onClose }: { onClose: () => void }) {
  const create = useMutation(api.support.createCompany);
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
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Modal
      title="Preparar una empresa"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="create-company"
            className="btn btn-primary"
            disabled={saving || name.trim().length < 2}
          >
            {saving ? "Creando…" : "Crear"}
          </button>
        </>
      }
    >
      <form
        id="create-company"
        className={list.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className={list.formIntro}>
          Queda sin dueño y sin enviar recordatorios hasta que la entregues.
        </p>
        <label>
          <span className="label">Nombre de la empresa</span>
          <input className="input" value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span className="label">Zona horaria (donde entregan)</span>
          <TimeZoneSelect value={timeZone} onChange={setTimeZone} />
        </label>
        <label>
          <span className="label">País</span>
          <CountrySelect value={country} onChange={setCountry} />
        </label>
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

function HandOverDialog({ company, onClose }: { company: Company; onClose: () => void }) {
  const handOver = useMutation(api.support.handOver);
  const [email, setEmail] = useState(company.handover?.email ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await handOver({ companyId: company._id, email });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Entregar ${company.name}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="hand-over"
            className="btn btn-primary"
            disabled={saving || !confirmed || !email.trim()}
          >
            {saving ? "Entregando…" : "Entregar"}
          </button>
        </>
      }
    >
      <form
        id="hand-over"
        className={list.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          <span className="label">Correo de Google del dueño</span>
          <input
            className="input"
            type="email"
            value={email}
            autoComplete="off"
            autoFocus
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <p className={list.formIntro}>
          Se conservan el logo, la configuración, los usuarios, los vehículos y los clientes que
          agregaste o importaste. No se le envía ningún aviso: tendrá acceso al entrar con esa cuenta.
        </p>
        <label className={list.checkLabel}>
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          Borrar para siempre los clientes de ejemplo y todas las entregas, visitas, rutas y contactos
        </label>
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

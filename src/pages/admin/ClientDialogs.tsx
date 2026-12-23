import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { CLIENT_REMINDERS_NOTICE, REMINDERS_AVAILABLE } from "../../../convex/lib/due";
import {
  MAX_CLIENT_ADDRESS,
  MAX_CLIENT_NAME,
  MAX_CLIENT_NOTES,
  normalizeKey,
} from "../../../convex/lib/text";
import { MAX_CONTACT_NAME, MAX_CONTACT_ROLE } from "../../../convex/lib/visits";
import { Modal } from "../../components/Modal";
import { formatDay, formatShort, startOfDay } from "../../lib/dates";
import { errorMessage } from "../../lib/errors";
import {
  REMINDER_CHANNEL_LABEL,
  REMINDER_KIND_LABEL,
  type NotifyChannel,
} from "../../lib/payment";
import { useSave } from "../../lib/useSave";
import styles from "./ListPage.module.css";

// What the office does to one client, from its page: rename it, merge it into
// another, and edit its contact data, its people and its payment reminders.
// And, from the list, add one by hand (`NewClientDialog`).

export type AdminClient = FunctionReturnType<typeof api.clients.listAdmin>[number];

export function RenameClientForm({
  client,
  onDone,
}: {
  client: Pick<AdminClient, "_id" | "name">;
  onDone: () => void;
}) {
  const rename = useMutation(api.clients.rename);
  const [name, setName] = useState(client.name);
  const { saving, error, run } = useSave();

  async function save() {
    await run(async () => {
      await rename({ clientId: client._id, name });
      onDone();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className={styles.renameRow}>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
          aria-label="Nuevo nombre"
        />
        <button type="submit" className="btn btn-primary" disabled={saving || !name.trim()}>
          Guardar
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone} disabled={saving}>
          Cancelar
        </button>
      </div>
      {error && <p className="error-text">{error}</p>}
    </form>
  );
}

/**
 * Asks which client `from` is the same as. `onConfirm` does the merge: after
 * it `from` no longer exists, and only the page knows where to go then.
 */
export function MergeClientDialog({
  from,
  onClose,
  onConfirm,
}: {
  from: Pick<AdminClient, "_id" | "name">;
  onClose: () => void;
  onConfirm: (intoId: Id<"clients">) => Promise<void>;
}) {
  const clients = useQuery(api.clients.listAdmin);
  const [filter, setFilter] = useState("");
  const [intoId, setIntoId] = useState<Id<"clients"> | "">("");
  const { saving, error, run } = useSave();

  const key = normalizeKey(filter);
  const options = (clients ?? []).filter(
    (c) => c._id !== from._id && (!key || normalizeKey(c.name).includes(key)),
  );
  const into = clients?.find((c) => c._id === intoId);

  async function confirm() {
    if (!intoId) return;
    await run(async () => {
      await onConfirm(intoId);
    });
  }

  return (
    <Modal
      title="Fusionar cliente"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void confirm()}
            disabled={!intoId || saving}
          >
            Fusionar
          </button>
        </>
      }
    >
      <p>
        Une <strong>{from.name}</strong> con otro cliente cuando es el mismo escrito diferente.
      </p>
      <label>
        <span className="label">Fusionar con</span>
        <input
          className="input"
          type="search"
          placeholder="Buscar cliente"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          autoFocus
        />
      </label>
      <select
        className={`input ${styles.mergeList}`}
        size={Math.min(8, Math.max(3, options.length))}
        value={intoId}
        onChange={(e) => setIntoId(e.target.value as Id<"clients">)}
        aria-label="Cliente destino"
      >
        {options.map((c) => (
          <option key={c._id} value={c._id}>
            {c.name}
          </option>
        ))}
      </select>
      {into && (
        <p>
          Las entregas, visitas, avisos de pago y paradas de rutas de <strong>{from.name}</strong>{" "}
          pasarán a <strong>{into.name}</strong>, y <strong>{from.name}</strong> se eliminará. Se
          conservan los datos de <strong>{into.name}</strong>; lo que le falte se toma de{" "}
          <strong>{from.name}</strong>. No se puede deshacer.
        </p>
      )}
      {error && <p className="error-text">{error}</p>}
    </Modal>
  );
}

/** What the form of a client's contact data starts with. */
type ClientDetails = Pick<AdminClient, "contactName" | "phone" | "address" | "notes">;

/** Who to ask for at the client, its phone, its address as written and the office's notes. */
export function ClientDetailsDialog({
  client,
  onClose,
}: {
  client: Pick<AdminClient, "_id" | "name"> & ClientDetails;
  onClose: () => void;
}) {
  const update = useMutation(api.clients.updateDetails);
  const [contactName, setContactName] = useState(client.contactName ?? "");
  const [phone, setPhone] = useState(client.phone ? `+${client.phone}` : "");
  const [address, setAddress] = useState(client.address ?? "");
  const [notes, setNotes] = useState(client.notes ?? "");
  const { saving, error, run } = useSave();

  const dirty =
    contactName.trim() !== (client.contactName ?? "") ||
    phone.replace(/\D/g, "") !== (client.phone ?? "") ||
    address.trim() !== (client.address ?? "") ||
    notes.trim() !== (client.notes ?? "");

  async function save() {
    await run(async () => {
      await update({ clientId: client._id, contactName, phone, address, notes });
      onClose();
    });
  }

  return (
    <Modal
      title="Datos del cliente"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="client-details-form"
            className="btn btn-primary"
            disabled={saving || !dirty}
          >
            Guardar
          </button>
        </>
      }
    >
      <form
        id="client-details-form"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className={styles.formIntro}>
          Con quién tratar en <strong>{client.name}</strong> y cómo encontrarlo. Solo lo ve la
          oficina.
        </p>
        <label>
          <span className="label">Contacto</span>
          <input
            className="input"
            placeholder="Nombre de la persona"
            maxLength={MAX_CONTACT_NAME}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Teléfono</span>
          <input
            className="input"
            type="tel"
            placeholder="987 123 4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Dirección</span>
          <input
            className="input"
            placeholder="Calle, número, colonia"
            maxLength={MAX_CLIENT_ADDRESS}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Notas</span>
          <textarea
            className={`input ${styles.notesInput}`}
            rows={4}
            placeholder="Horarios, indicaciones para entregar, acuerdos…"
            maxLength={MAX_CLIENT_NOTES}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

/** One of the people saved at a client, as its page lists them. */
export type SavedPerson = NonNullable<FunctionReturnType<typeof api.clients.get>>["contacts"][number];

/**
 * Corrects one of a client's saved people: a misspelled name, a new job or
 * number. What the salespeople and drivers pick from then on; the visits and
 * deliveries the person was in keep what was said then.
 */
export function ContactDialog({ contact, onClose }: { contact: SavedPerson; onClose: () => void }) {
  const update = useMutation(api.clientContacts.update);
  const [name, setName] = useState(contact.name);
  const [role, setRole] = useState(contact.role ?? "");
  const [whatsapp, setWhatsapp] = useState(contact.whatsapp ? `+${contact.whatsapp}` : "");
  const { saving, error, run } = useSave();

  const dirty =
    name.trim() !== contact.name ||
    role.trim() !== (contact.role ?? "") ||
    whatsapp.replace(/\D/g, "") !== (contact.whatsapp ?? "");

  async function save() {
    await run(async () => {
      await update({ contactId: contact._id, name, role, whatsapp });
      onClose();
    });
  }

  return (
    <Modal
      title="Editar contacto"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="contact-form"
            className="btn btn-primary"
            disabled={saving || !dirty || !name.trim()}
          >
            Guardar
          </button>
        </>
      }
    >
      <form
        id="contact-form"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className={styles.formIntro}>
          Así lo verán los vendedores y los choferes al elegirlo. Las visitas y entregas ya
          registradas no cambian.
        </p>
        <label>
          <span className="label">Nombre</span>
          <input
            className="input"
            maxLength={MAX_CONTACT_NAME}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Puesto</span>
          <input
            className="input"
            placeholder="Dueño, Compras, Almacén…"
            maxLength={MAX_CONTACT_ROLE}
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </label>
        <label>
          <span className="label">WhatsApp</span>
          <input
            className="input"
            type="tel"
            placeholder="987 123 4567"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
          />
        </label>
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

const CHANNEL_OPTIONS: { value: NotifyChannel | ""; label: string }[] = [
  { value: "", label: "No avisar" },
  { value: "email", label: "Correo" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "ambos", label: "Ambos" },
];

/** Choices shown side by side, one of them picked. */
function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div>
      <span className="label">{label}</span>
      <div className={`${styles.channels} ${className ?? ""}`} role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            className={`${styles.channel} ${option.value === value ? styles.channelSelected : ""}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Contact data, credit days and channel for a client's payment reminders. */
export function BillingDialog({ client, onClose }: { client: AdminClient; onClose: () => void }) {
  const update = useMutation(api.clients.updateBilling);
  const [email, setEmail] = useState(client.email ?? "");
  const [whatsapp, setWhatsapp] = useState(client.whatsapp ? `+${client.whatsapp}` : "");
  const [creditDays, setCreditDays] = useState(client.creditDays?.toString() ?? "");
  const [notifyBy, setNotifyBy] = useState<NotifyChannel | "">(client.notifyBy ?? "");
  const { saving, error, run } = useSave();

  const dirty =
    email.trim().toLowerCase() !== (client.email ?? "") ||
    whatsapp.replace(/\D/g, "") !== (client.whatsapp ?? "") ||
    creditDays.trim() !== (client.creditDays?.toString() ?? "") ||
    notifyBy !== (client.notifyBy ?? "");

  async function save() {
    await run(async () => {
      await update({
        clientId: client._id,
        email,
        whatsapp,
        creditDays: creditDays.trim() === "" ? null : Number(creditDays),
        notifyBy: notifyBy || null,
      });
      onClose();
    });
  }

  return (
    <Modal
      title="Recordatorios de pago"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="billing-form"
            className="btn btn-primary"
            disabled={saving || !dirty}
          >
            Guardar
          </button>
        </>
      }
    >
      <form
        id="billing-form"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <p className={styles.formIntro}>
          <strong>{client.name}</strong> recibe un aviso una semana antes de la fecha límite de pago
          de cada entrega a crédito, y otro el día que vence.
        </p>
        <label>
          <span className="label">Días de crédito (de la entrega a la fecha límite de pago)</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            step={1}
            placeholder="Por ejemplo, 30"
            value={creditDays}
            onChange={(e) => setCreditDays(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Correo</span>
          <input
            className="input"
            type="email"
            placeholder="pagos@cliente.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          <span className="label">WhatsApp (con clave de país)</span>
          <input
            className="input"
            type="tel"
            placeholder="+52 987 123 4567"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
          />
        </label>
        <Choices label="Avisar por" options={CHANNEL_OPTIONS} value={notifyBy} onChange={setNotifyBy} />
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

/**
 * The last reminders sent to a client, and a button to send a test one. The
 * test goes to what is saved.
 */
export function ReminderHistory({ client }: { client: Pick<AdminClient, "_id" | "notifyBy"> }) {
  const sendTest = useMutation(api.reminders.sendTest);
  const history = useQuery(api.reminders.listForClient, { clientId: client._id });
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function test() {
    setTesting(true);
    setTested(false);
    setError(null);
    try {
      await sendTest({ clientId: client._id });
      setTested(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className={styles.history}>
      <div className={styles.historyHeader}>
        <span className="label">Últimos avisos</span>
        {REMINDERS_AVAILABLE && (
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => void test()}
            disabled={testing || !client.notifyBy}
            title={client.notifyBy ? undefined : "Elige primero por dónde avisarle"}
          >
            Enviar prueba
          </button>
        )}
      </div>
      {error && <p className="error-text">{error}</p>}
      {tested && (
        <p className={styles.muted}>Prueba en camino: el resultado aparece aquí en unos segundos.</p>
      )}
      {history === undefined ? null : history.length === 0 ? (
        <p className={styles.muted}>Aún no se le ha enviado ningún aviso.</p>
      ) : (
        <ul className={styles.historyList}>
          {history.map((r) => (
            <li key={r._id}>
              <div>
                <strong>{REMINDER_KIND_LABEL[r.kind]}</strong> por{" "}
                {REMINDER_CHANNEL_LABEL[r.channel]} · {formatShort(r.sentAt)}
              </div>
              <div className={styles.muted}>
                {r.invoiceNumbers.length === 1 ? "Factura" : "Facturas"}{" "}
                {r.invoiceNumbers.join(", ")} · vence el {formatDay(startOfDay(r.dueDate))}
              </div>
              {r.status === "error" ? (
                <div className="error-text">No se envió: {r.error}</div>
              ) : (
                <div className={styles.sent}>Enviado a {r.to}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TYPE_OPTIONS: { value: "cliente" | "prospecto"; label: string }[] = [
  { value: "cliente", label: "Cliente" },
  { value: "prospecto", label: "Prospecto" },
];

/**
 * Adds a client by hand, with what the office knows of it. Warns while the
 * name is typed if the client is there already, written however.
 */
export function NewClientDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (clientId: Id<"clients">) => void;
}) {
  const create = useMutation(api.clients.create);
  const clients = useQuery(api.clients.listAdmin);
  const [name, setName] = useState("");
  const [type, setType] = useState<"cliente" | "prospecto">("cliente");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [creditDays, setCreditDays] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [notifyBy, setNotifyBy] = useState<NotifyChannel | "">("");
  const { saving, error, run } = useSave();

  const key = normalizeKey(name);
  const clash = key ? clients?.find((c) => normalizeKey(c.name) === key) : undefined;

  async function save() {
    await run(async () => {
      const clientId = await create({
        name,
        prospect: type === "prospecto",
        contactName,
        phone,
        address,
        notes,
        email,
        whatsapp,
        creditDays: creditDays.trim() === "" ? null : Number(creditDays),
        notifyBy: notifyBy || null,
      });
      onCreated(clientId);
    });
  }

  return (
    <Modal
      title="Nuevo cliente"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form="new-client-form"
            className="btn btn-primary"
            disabled={saving || !key || clash !== undefined}
          >
            Agregar
          </button>
        </>
      }
    >
      <form
        id="new-client-form"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          <span className="label">Nombre</span>
          <input
            className="input"
            placeholder="Como lo conocen los choferes"
            maxLength={MAX_CLIENT_NAME}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        {clash && (
          <p className={styles.warning}>
            Ya existe{" "}
            <Link to={`/clientes/${clash._id}`}>
              <strong>{clash.name}</strong>
            </Link>
            . Ábrelo para editar sus datos.
          </p>
        )}
        <Choices
          label="Tipo"
          options={TYPE_OPTIONS}
          value={type}
          onChange={setType}
          className={styles.twoChoices}
        />
        <p className={styles.formIntro}>
          {type === "cliente"
            ? "Los choferes lo encuentran al registrar una entrega."
            : "Solo lo ven los vendedores, hasta su primer pedido o entrega."}
        </p>
        <label>
          <span className="label">Contacto</span>
          <input
            className="input"
            placeholder="Nombre de la persona"
            maxLength={MAX_CONTACT_NAME}
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Teléfono</span>
          <input
            className="input"
            type="tel"
            placeholder="987 123 4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Dirección</span>
          <input
            className="input"
            placeholder="Calle, número, colonia"
            maxLength={MAX_CLIENT_ADDRESS}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </label>
        <label>
          <span className="label">Notas</span>
          <textarea
            className={`input ${styles.notesInput}`}
            rows={3}
            placeholder="Horarios, indicaciones para entregar, acuerdos…"
            maxLength={MAX_CLIENT_NOTES}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        <h3 className={styles.formSection}>Recordatorios de pago</h3>
        {REMINDERS_AVAILABLE ? (
          <>
            <p className={styles.formIntro}>
              Opcional: un aviso una semana antes de la fecha límite de pago de cada entrega a crédito, y
              otro el día que vence.
            </p>
            <label>
              <span className="label">Días de crédito</span>
              <input
                className="input"
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                step={1}
                placeholder="Por ejemplo, 30"
                value={creditDays}
                onChange={(e) => setCreditDays(e.target.value)}
              />
            </label>
            <label>
              <span className="label">Correo</span>
              <input
                className="input"
                type="email"
                placeholder="pagos@cliente.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              <span className="label">WhatsApp (con clave de país)</span>
              <input
                className="input"
                type="tel"
                placeholder="+52 987 123 4567"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </label>
            <Choices label="Avisar por" options={CHANNEL_OPTIONS} value={notifyBy} onChange={setNotifyBy} />
          </>
        ) : (
          <p className={styles.warning}>{CLIENT_REMINDERS_NOTICE}</p>
        )}
        {error && <p className="error-text">{error}</p>}
      </form>
    </Modal>
  );
}

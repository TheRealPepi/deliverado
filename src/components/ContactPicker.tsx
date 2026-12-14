import { useState } from "react";
import { MAX_CONTACT_NAME, MAX_CONTACT_ROLE } from "../../convex/lib/visits";
import {
  hasPerson,
  NO_PERSON,
  personLabel,
  pickedPerson,
  type PickedPerson,
  type SavedContact,
} from "../lib/contacts";
import { CONTACT_ROLES } from "../lib/visit";
import { Chips } from "./Chips";
import { ReviewRow } from "./WizardSteps";
import shared from "./WizardSteps.module.css";

const OTHER_ROLE = "Otro";
const ROLE_OPTIONS = [...CONTACT_ROLES, OTHER_ROLE].map((value) => ({ value, label: value }));

/** What the list offers besides the saved people. */
const NEW_PERSON = "new";

/**
 * Who it was, at a client: one of its saved people, picked from a list, or
 * someone new, typed. Someone picked keeps their name; their job and WhatsApp
 * are shown and can be corrected after tapping "Editar", and whoever saves it
 * brings the saved person up to date.
 * With no saved people there is no list: only the fields.
 */
export function ContactPicker({
  saved,
  value,
  onChange,
  nameOnly = false,
}: {
  /** The client's saved people, newest first. */
  saved: SavedContact[];
  value: PickedPerson;
  onChange: (person: PickedPerson) => void;
  /** Only the name is needed: the job and the WhatsApp are asked for as optional. */
  nameOnly?: boolean;
}) {
  // Someone picked who is no longer in the list (removed since) is someone new.
  const picked = saved.find((contact) => contact._id === value.contactId);
  // "Otra persona…" was chosen, or someone is already typed (also when the
  // list only arrives after they started typing: the fields must not go away).
  const [adding, setAdding] = useState(false);
  const choice = picked ? picked._id : adding || hasPerson(value) ? NEW_PERSON : "";
  const showFields = saved.length === 0 || choice !== "";

  return (
    <div className={shared.fields}>
      {saved.length > 0 && (
        <label className={shared.field}>
          <span className="label">Persona</span>
          <select
            className="input"
            value={choice}
            onChange={(e) => {
              const contact = saved.find((c) => c._id === e.target.value);
              setAdding(!contact);
              onChange(contact ? pickedPerson(contact) : NO_PERSON);
            }}
          >
            <option value="" disabled>
              Elige a la persona…
            </option>
            {saved.map((contact) => (
              <option key={contact._id} value={contact._id}>
                {personLabel(contact)}
              </option>
            ))}
            <option value={NEW_PERSON}>Otra persona…</option>
          </select>
        </label>
      )}

      {/* A new one for each person: what was tapped for one isn't the next one's. */}
      {showFields &&
        (picked ? (
          <PickedDetails key={picked._id} value={value} onChange={onChange} nameOnly={nameOnly} />
        ) : (
          <PersonFields key={NEW_PERSON} value={value} onChange={onChange} nameOnly={nameOnly} />
        ))}
    </div>
  );
}

/**
 * Someone picked from the list: what is saved of them, to read. Correcting it
 * (a new job, another number) takes a tap on "Editar" first, so it isn't
 * changed by accident. It opens by itself when something that is needed is
 * missing, as for someone a driver saved with only their name.
 */
function PickedDetails({
  value,
  onChange,
  nameOnly,
}: {
  value: PickedPerson;
  onChange: (person: PickedPerson) => void;
  nameOnly: boolean;
}) {
  const [editing, setEditing] = useState(
    () => !nameOnly && (!value.role.trim() || !value.whatsapp.trim()),
  );
  if (editing) return <PersonFields value={value} onChange={onChange} fixedName nameOnly={nameOnly} />;
  return (
    <div className={`card ${shared.review}`}>
      <ReviewRow label="Puesto y WhatsApp" onEdit={() => setEditing(true)}>
        <div className={shared.reviewStacked}>
          <span>{value.role.trim() || "Sin puesto"}</span>
          <span className={shared.muted}>{value.whatsapp.trim() || "Sin WhatsApp"}</span>
        </div>
      </ReviewRow>
    </div>
  );
}

function PersonFields({
  value,
  onChange,
  fixedName = false,
  nameOnly,
}: {
  value: PickedPerson;
  onChange: (person: PickedPerson) => void;
  /** Someone picked from the list: the list already says who. */
  fixedName?: boolean;
  nameOnly: boolean;
}) {
  // A job that isn't one of the buttons is typed: after tapping "Otro", or
  // because the one they already have isn't a button.
  const [otherTapped, setOtherTapped] = useState(false);
  const typing = otherTapped || (value.role !== "" && !CONTACT_ROLES.includes(value.role));
  const optional = nameOnly ? " (opcional)" : "";

  return (
    <>
      {!fixedName && (
        <label className={shared.field}>
          <span className="label">Nombre</span>
          <input
            className="input"
            value={value.name}
            // A name that is typed is nobody from the list.
            onChange={(e) => onChange({ ...value, contactId: undefined, name: e.target.value })}
            maxLength={MAX_CONTACT_NAME}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="done"
          />
        </label>
      )}

      <div className={shared.field}>
        <span className="label">Puesto{optional}</span>
        <Chips
          label="Puesto"
          options={ROLE_OPTIONS}
          value={typing ? OTHER_ROLE : value.role || undefined}
          onChange={(role) => {
            setOtherTapped(role === OTHER_ROLE);
            // Where it isn't needed, a second tap takes the answer back.
            const cleared = role === OTHER_ROLE || (nameOnly && role === value.role);
            onChange({ ...value, role: cleared ? "" : role });
          }}
        />
        {typing && (
          <input
            className="input"
            placeholder="Escribe el puesto"
            aria-label="Puesto"
            value={value.role}
            onChange={(e) => onChange({ ...value, role: e.target.value })}
            maxLength={MAX_CONTACT_ROLE}
            autoComplete="off"
            enterKeyHint="done"
            // Only right after tapping "Otro", not for a job they already had.
            autoFocus={otherTapped}
          />
        )}
      </div>

      <label className={shared.field}>
        <span className="label">WhatsApp{optional}</span>
        <input
          className="input"
          type="tel"
          inputMode="tel"
          placeholder="987 123 4567"
          value={value.whatsapp}
          onChange={(e) => onChange({ ...value, whatsapp: e.target.value })}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
    </>
  );
}

import { useEffect, useRef, useState } from "react";
import {
  MAX_NEXT_STEP,
  MAX_REJECTION_NOTE,
  needsFollowUp,
  needsResultPhoto,
} from "../../../convex/lib/visits";
import { Chips } from "../../components/Chips";
import { ColorChoices } from "../../components/ColorChoices";
import { ContactPicker } from "../../components/ContactPicker";
import { PinIcon } from "../../components/Icons";
import { PhotoCapture } from "../../components/PhotoCapture";
import { Spinner } from "../../components/Spinner";
import { VisitResultBadge } from "../../components/VisitResultBadge";
import { MapPreview, ReviewRow, Thumb } from "../../components/WizardSteps";
import shared from "../../components/WizardSteps.module.css";
import { formatIsoLong, formatTime, isoDate, shiftDays } from "../../lib/dates";
import type { LatLng } from "../../lib/draft";
import { getPosition } from "../../lib/geolocation";
import type { LocalVisit, ReportDraft } from "../../lib/localVisit";
import type { PickedPerson, SavedContact } from "../../lib/contacts";
import {
  FOLLOW_UP_IN,
  formatAmount,
  NEXT_STEPS,
  parseAmount,
  VISIT_REJECTION_LABEL,
  VISIT_REJECTIONS,
  VISIT_RESULT_META,
  VISIT_RESULTS,
  VISIT_TYPE_LABEL,
  visitResultPhotoCaption,
  visitResultStyle,
  type VisitResult,
} from "../../lib/visit";
import type { CheckInDraft, CheckInStepKey, VisitStepKey } from "../../lib/visitSteps";
import styles from "./steps.module.css";

// ---------------------------------------------------------------- Llegada

/** The check-in, to look over before "Empezar visita" starts the visit. */
export function ConfirmArrivalStep({
  draft,
  onEdit,
}: {
  draft: CheckInDraft;
  onEdit: (key: CheckInStepKey) => void;
}) {
  return (
    <div className={shared.stack}>
      <div className={`card ${shared.review}`}>
        <ReviewRow label="Cliente" onEdit={() => onEdit("client")}>
          <strong>{draft.clientName}</strong>
          {!draft.clientId && <span className={shared.newTag}>Nuevo</span>}
          {draft.type && <span className={shared.muted}>{VISIT_TYPE_LABEL[draft.type]}</span>}
        </ReviewRow>
        <ReviewRow label="Foto" onEdit={() => onEdit("storefront")}>
          <div className={shared.thumbs}>
            <Thumb blob={draft.storefront} label="Fachada" />
          </div>
        </ReviewRow>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Ubicación

/**
 * Where the phone says they are during the visit, as proof of it: the first
 * thing after "Empezar visita". Asked on reaching the step, and again whenever
 * they want a better one.
 */
export function LocationStep({
  value,
  onChange,
}: {
  value: LatLng | undefined;
  onChange: (location: LatLng) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function capture() {
    setBusy(true);
    setError(null);
    try {
      // Not one from before: it's the proof of where they are now.
      onChange(await getPosition(0));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const asked = useRef(false);
  useEffect(() => {
    if (value || asked.current) return;
    asked.current = true;
    void capture();
    // Once per visit to this step.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={shared.stack}>
      {value ? (
        <>
          <MapPreview point={value} title="Tu ubicación" />
          <button type="button" className="btn btn-ghost btn-lg" onClick={capture} disabled={busy}>
            {busy ? <Spinner size={20} /> : <PinIcon size={20} />}
            Actualizar ubicación
          </button>
        </>
      ) : (
        <button type="button" className={shared.bigAction} onClick={capture} disabled={busy}>
          {busy ? <Spinner size={40} /> : <PinIcon size={44} />}
          <span>{busy ? "Obteniendo ubicación…" : "Obtener ubicación"}</span>
        </button>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- Contacto

/**
 * Who they spoke with: one of the client's saved people (`saved`), or someone
 * new. `value.contactId` is which saved person it is, when it is one.
 */
export function ContactStep({
  saved,
  value,
  card,
  cardOnFile,
  onChange,
  onCard,
}: {
  saved: SavedContact[];
  value: PickedPerson;
  card: Blob | undefined;
  /** The person picked is saved with their card: another photo is theirs to offer. */
  cardOnFile: boolean;
  onChange: (person: PickedPerson) => void;
  onCard: (photo: Blob | undefined) => void;
}) {
  return (
    <div className={shared.fields}>
      <ContactPicker saved={saved} value={value} onChange={onChange} />

      <div className={shared.field}>
        <span className="label">Tarjeta de presentación{cardOnFile ? " (opcional)" : ""}</span>
        {cardOnFile && !card && (
          <span className={shared.muted}>Ya tenemos su tarjeta. Toma otra solo si cambió.</span>
        )}
        <PhotoCapture
          compact
          kind="document"
          alt="Tarjeta de presentación"
          label="Tomar foto de la tarjeta"
          value={card}
          onChange={onCard}
        />
        {card && (
          <button type="button" className={styles.remove} onClick={() => onCard(undefined)}>
            Quitar la foto
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Resultado

const RESULT_OPTIONS = VISIT_RESULTS.map((value) => ({
  value,
  label: VISIT_RESULT_META[value].label,
  style: visitResultStyle(value),
}));

const REJECTION_OPTIONS = VISIT_REJECTIONS.map((value) => ({
  value,
  label: VISIT_REJECTION_LABEL[value],
}));

type ResultValue = Pick<ReportDraft, "result" | "orderAmount" | "rejectionReason" | "rejectionNote">;

/** What the photo a result asks for is of (`needsResultPhoto`). */
const RESULT_PHOTO: Record<"cotizacion" | "muestra", { label: string; button: string }> = {
  cotizacion: { label: "¿Qué pidió cotizar?", button: "Tomar foto de lo que pidió" },
  muestra: { label: "Muestra que dejaste", button: "Tomar foto de la muestra" },
};

export function ResultStep({
  value,
  onChange,
  photo,
  onPhoto,
}: {
  value: ResultValue;
  onChange: (changes: Partial<ResultValue>) => void;
  /** Of what they asked a quote for, or of the sample left. */
  photo: Blob | undefined;
  onPhoto: (photo: Blob) => void;
}) {
  const photoFor =
    value.result === "cotizacion" || value.result === "muestra" ? RESULT_PHOTO[value.result] : null;
  return (
    <div className={shared.fields}>
      <ColorChoices
        label="Resultado de la visita"
        options={RESULT_OPTIONS}
        value={value.result}
        onChange={(result) => onChange({ result })}
      />

      {value.result === "pedido" && (
        <label className={shared.field}>
          <span className="label">Monto del pedido</span>
          <input
            className={`input ${shared.bigInput}`}
            inputMode="decimal"
            placeholder="$ 0.00"
            value={value.orderAmount}
            onChange={(e) => onChange({ orderAmount: e.target.value })}
            autoComplete="off"
            enterKeyHint="done"
            autoFocus
          />
        </label>
      )}

      {value.result === "no_interesado" && (
        <div className={shared.field}>
          <span className="label">¿Por qué no le interesó?</span>
          <Chips
            label="Motivo"
            options={REJECTION_OPTIONS}
            value={value.rejectionReason}
            onChange={(rejectionReason) => onChange({ rejectionReason })}
          />
          {value.rejectionReason === "otro" && (
            <input
              className="input"
              placeholder="¿Por qué?"
              aria-label="Motivo"
              value={value.rejectionNote ?? ""}
              onChange={(e) => onChange({ rejectionNote: e.target.value })}
              maxLength={MAX_REJECTION_NOTE}
              autoComplete="off"
              enterKeyHint="done"
              autoFocus
            />
          )}
        </div>
      )}

      {photoFor && (
        <div className={shared.field}>
          <span className="label">{photoFor.label}</span>
          <PhotoCapture
            compact
            alt={visitResultPhotoCaption(value.result!)}
            label={photoFor.button}
            value={photo}
            onChange={onPhoto}
          />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Próximo paso

type NextValue = Pick<ReportDraft, "nextStep" | "followUpOn">;

export function NextStep({
  result,
  visitDay,
  value,
  onChange,
}: {
  result: Exclude<VisitResult, "no_interesado">;
  /** The follow-up can't be before the day of the visit. */
  visitDay: string;
  value: NextValue;
  onChange: (changes: Partial<NextValue>) => void;
}) {
  const today = isoDate();
  const days = FOLLOW_UP_IN.map((o) => ({ value: shiftDays(today, o.days), label: o.label }));
  const suggestions = NEXT_STEPS[result];
  return (
    <div className={shared.fields}>
      <div className={shared.field}>
        <span className="label">¿Qué sigue?</span>
        {suggestions.length > 0 && (
          <Chips
            label="Próximo paso"
            options={suggestions.map((step) => ({ value: step, label: step }))}
            value={value.nextStep}
            onChange={(nextStep) => onChange({ nextStep })}
          />
        )}
        <input
          className="input"
          placeholder={suggestions.length > 0 ? "O escríbelo" : "¿Qué vas a hacer?"}
          aria-label="Próximo paso"
          value={value.nextStep}
          onChange={(e) => onChange({ nextStep: e.target.value })}
          maxLength={MAX_NEXT_STEP}
          autoComplete="off"
          enterKeyHint="done"
        />
      </div>

      <div className={shared.field}>
        <span className="label">¿Cuándo?</span>
        <Chips
          label="Fecha de seguimiento"
          options={days}
          value={value.followUpOn}
          onChange={(followUpOn) => onChange({ followUpOn })}
        />
        <input
          className="input"
          type="date"
          aria-label="Fecha de seguimiento"
          min={visitDay}
          value={value.followUpOn}
          onChange={(e) => onChange({ followUpOn: e.target.value })}
        />
        {value.followUpOn && <p className={styles.day}>{formatIsoLong(value.followUpOn)}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Revisión

export function FinishStep({
  draft,
  client,
  arrivedAt,
  askLocation,
  leftLocation,
  askStorefront,
  onEdit,
}: {
  draft: ReportDraft;
  /** Who the visit is with: said on arriving, not part of the report. */
  client: Pick<LocalVisit, "clientId" | "clientName" | "type">;
  /** When the visit started. When it ends is the tap that saves this. */
  arrivedAt: number;
  /** Where they are is one of this report's steps (see `visitSteps`). */
  askLocation: boolean;
  leftLocation: LatLng | undefined;
  /** The storefront photo is this report's to take (see `visitSteps`), not the check-in's. */
  askStorefront: boolean;
  onEdit: (key: VisitStepKey) => void;
}) {
  const amount = parseAmount(draft.orderAmount);
  return (
    <div className={`card ${shared.review}`}>
      <ReviewRow label="Llegada">{formatTime(arrivedAt)}</ReviewRow>
      <ReviewRow label="Cliente">
        <strong>{client.clientName}</strong>
        {!client.clientId && <span className={shared.newTag}>Nuevo</span>}
        {client.type && <span className={shared.muted}>{VISIT_TYPE_LABEL[client.type]}</span>}
      </ReviewRow>
      {askLocation && (
        <ReviewRow label="Ubicación" onEdit={() => onEdit("location")}>
          {leftLocation ? (
            <>
              {leftLocation.lat.toFixed(5)}, {leftLocation.lng.toFixed(5)}
              {leftLocation.accuracy !== undefined && (
                <span className={shared.muted}>±{Math.round(leftLocation.accuracy)} m</span>
              )}
            </>
          ) : (
            "—"
          )}
        </ReviewRow>
      )}
      <ReviewRow label="Con quién hablaste" onEdit={() => onEdit("contact")}>
        <div className={shared.reviewStacked}>
          <span>
            {draft.contact.name.trim()} · {draft.contact.role.trim()}
          </span>
          <span className={shared.muted}>{draft.contact.whatsapp.trim()}</span>
        </div>
      </ReviewRow>
      <ReviewRow label="Resultado" onEdit={() => onEdit("result")}>
        {draft.result ? <VisitResultBadge result={draft.result} /> : "—"}
        {draft.result === "pedido" && amount !== undefined && <strong>{formatAmount(amount)}</strong>}
        {draft.result === "no_interesado" && draft.rejectionReason && (
          <span className={shared.muted}>
            {VISIT_REJECTION_LABEL[draft.rejectionReason]}
            {draft.rejectionReason === "otro" && draft.rejectionNote?.trim()
              ? `: ${draft.rejectionNote.trim()}`
              : ""}
          </span>
        )}
      </ReviewRow>
      {draft.result && needsFollowUp(draft.result) && (
        <ReviewRow label="Próximo paso" onEdit={() => onEdit("next")}>
          <div className={shared.reviewStacked}>
            <span>{draft.nextStep.trim() || "—"}</span>
            {draft.followUpOn && (
              <span className={shared.muted}>{formatIsoLong(draft.followUpOn)}</span>
            )}
          </div>
        </ReviewRow>
      )}
      <ReviewRow label="Fotos" onEdit={askStorefront ? () => onEdit("storefront") : undefined}>
        <div className={shared.thumbs}>
          <Thumb blob={draft.photos.storefront} label="Fachada" />
          {draft.photos.card && <Thumb blob={draft.photos.card} label="Tarjeta" />}
          {draft.result && needsResultPhoto(draft.result) && draft.photos.result && (
            <Thumb blob={draft.photos.result} label={draft.result === "cotizacion" ? "Cotización" : "Muestra"} />
          )}
        </div>
      </ReviewRow>
    </div>
  );
}

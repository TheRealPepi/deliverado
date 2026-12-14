import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { PhotoCapture } from "../../components/PhotoCapture";
import { FullScreenSpinner } from "../../components/Spinner";
import { WizardFrame } from "../../components/WizardFrame";
import { contactsOf, hasPerson, type ClientContacts } from "../../lib/contacts";
import { isoDate } from "../../lib/dates";
import type { DoneState } from "../../lib/fieldHome";
import {
  isActive,
  listLocalVisits,
  reportOf,
  type LocalVisit,
  type ReportDraft,
} from "../../lib/localVisit";
import type { Me } from "../../lib/me";
import { PhotoReadError } from "../../lib/outbox";
import { useOnline } from "../../lib/useOnline";
import { useVisitsOutbox } from "../../lib/VisitsOutboxProvider";
import { visitStepProblem, visitSteps, type VisitStepKey } from "../../lib/visitSteps";
import { ContactStep, FinishStep, LocationStep, NextStep, ResultStep } from "./steps";

/** The report is filled in during the visit, until "Terminar visita" saves it. */
const canReport = (visit: LocalVisit | undefined): visit is LocalVisit =>
  visit !== undefined && visit.reportSavedAt === undefined;

/**
 * The report of the visit they're on: where they are, who they saw and how it
 * went. "Empezar visita" opens it, and they can leave it and come back from
 * the home screen. Its last step's "Terminar visita" ends the visit, at that
 * moment, and saves the report with it.
 */
export function VisitWizard({
  me,
  contacts,
}: {
  me: Me;
  /** Everyone saved at every client, to pick who they spoke with. */
  contacts: ClientContacts | undefined;
}) {
  const navigate = useNavigate();
  const online = useOnline();
  const outbox = useVisitsOutbox()!;

  // The visit as it is on the phone when the wizard opens, read from there and
  // not from what the home screen last saw: the report may have been edited
  // since. `null` when there is none to report.
  const [visit, setVisit] = useState<LocalVisit | null | undefined>(undefined);
  // The storefront photo is the check-in's. The report only asks for it when
  // the visit has none as the wizard opens (it started before the check-in
  // took it), or when the one it has can't be read. Not worked out again as
  // they take it: the step they're on wouldn't go away under them.
  const [askStorefront, setAskStorefront] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listLocalVisits(me._id)
      .then((all) => all.find(isActive))
      .catch(() => undefined)
      .then((active) => {
        const toReport = canReport(active) ? active : null;
        setAskStorefront(toReport !== null && !toReport.photos.storefront);
        setVisit(toReport);
      });
  }, [me._id]);

  if (visit === undefined) return <FullScreenSpinner />;
  if (visit === null) return <Navigate to="/" replace />;

  const steps = visitSteps(visit, askStorefront);
  const found = steps.findIndex((s) => s.key === visit.step);
  const stepIndex = found === -1 ? 0 : found;
  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;
  // The client's saved people, to pick who they spoke with.
  const saved = contactsOf(contacts, visit.clientId);
  // A list kept by the phone from before this was sent says nothing: no card then.
  const cardOnFile = saved.find((contact) => contact._id === visit.contactId)?.hasCard === true;
  const context = {
    phoneCountryCode: me.company.phoneCountryCode,
    visitDay: isoDate(visit.arrivedAt),
    askStorefront,
    cardOnFile,
  };

  // Kept on the phone as it is typed: they can close the app and come back to it.
  const patch = (changes: Partial<ReportDraft>) => {
    setError(null);
    setVisit((v) => v && { ...v, ...changes });
    outbox.patchReport(visit.id, changes);
  };

  // Where they are isn't part of the report: it is the visit's, like its times.
  const locate = (leftLocation: NonNullable<LocalVisit["leftLocation"]>) => {
    setError(null);
    setVisit((v) => v && { ...v, leftLocation });
    outbox.locateDeparture(visit.id, leftLocation);
  };

  const goTo = (key: VisitStepKey) => {
    patch({ step: key });
    window.scrollTo(0, 0);
  };

  // "Terminar visita": the departure and the report, saved on the phone with
  // or without signal; VisitsOutboxProvider uploads them.
  async function save(v: LocalVisit) {
    setBusy(true);
    setError(null);
    try {
      await outbox.saveReport(v.id, reportOf(v), v.leftLocation);
    } catch (e) {
      if (e instanceof PhotoReadError) {
        // It may be the storefront's, taken in the check-in: the report asks for it now.
        setAskStorefront(true);
        setError("No se pudo leer una de las fotos. Vuelve a tomarla e inténtalo de nuevo.");
      } else {
        setError((e as Error).message);
      }
      setBusy(false);
      return;
    }
    navigate("/", {
      replace: true,
      state: { done: "visit", name: v.clientName, queued: !online } satisfies DoneState,
    });
  }

  // Never silently disabled: a tap with something missing says what.
  function next() {
    const problem =
      // With a list to pick from, the name isn't on screen until they choose.
      step.key === "contact" && saved.length > 0 && !hasPerson(visit!.contact)
        ? "Elige con quién hablaste, u «Otra persona…» si no está en la lista."
        : visitStepProblem(step.key, visit!, context);
    if (problem) setError(problem);
    else if (isLast) void save(visit!);
    else goTo(steps[stepIndex + 1].key);
  }

  return (
    <WizardFrame
      title="Reporte de la visita"
      detail={visit.clientName}
      closeLabel="Salir (tu avance se guarda)"
      stepIndex={stepIndex}
      stepCount={steps.length}
      heading={step.title}
      hint={step.hint}
      error={error}
      busy={busy}
      saveLabel="Terminar visita"
      onBack={stepIndex > 0 ? () => goTo(steps[stepIndex - 1].key) : undefined}
      onNext={next}
    >
      {step.key === "location" && <LocationStep value={visit.leftLocation} onChange={locate} />}

      {step.key === "storefront" && (
        <PhotoCapture
          alt="Fachada del negocio"
          label="Tomar foto de la fachada"
          value={visit.photos.storefront}
          onChange={(storefront) => patch({ photos: { ...visit.photos, storefront } })}
        />
      )}

      {step.key === "contact" && (
        <ContactStep
          saved={saved}
          value={{ ...visit.contact, contactId: visit.contactId }}
          card={visit.photos.card}
          cardOnFile={cardOnFile}
          // `contactId` always, to forget who was picked when it's someone new.
          onChange={({ contactId, ...contact }) => patch({ contact, contactId })}
          onCard={(card) => patch({ photos: { ...visit.photos, card } })}
        />
      )}

      {step.key === "result" && (
        <ResultStep
          value={visit}
          onChange={patch}
          photo={visit.photos.result}
          onPhoto={(result) => patch({ photos: { ...visit.photos, result } })}
        />
      )}

      {step.key === "next" && visit.result && visit.result !== "no_interesado" && (
        <NextStep
          result={visit.result}
          visitDay={context.visitDay}
          value={visit}
          onChange={patch}
        />
      )}

      {step.key === "finish" && (
        <FinishStep
          draft={visit}
          client={visit}
          arrivedAt={visit.arrivedAt}
          askLocation={!visit.departureMissed}
          leftLocation={visit.leftLocation}
          askStorefront={askStorefront}
          onEdit={goTo}
        />
      )}
    </WizardFrame>
  );
}

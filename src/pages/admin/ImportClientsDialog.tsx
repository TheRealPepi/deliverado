import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { DownloadIcon } from "../../components/Icons";
import { Modal } from "../../components/Modal";
import { FIELD_LABEL, previewImport, type Change, type PreviewRow } from "../../lib/clientImport";
import { errorMessage } from "../../lib/errors";
import { downloadTemplateXlsx, readSpreadsheet, SPREADSHEET_ACCEPT } from "../../lib/spreadsheet";
import { useSave } from "../../lib/useSave";
import styles from "./ListPage.module.css";

type Loaded = { fileName: string; rows: PreviewRow[] };
type Result = { created: number; updated: number; skipped: number };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Clients from a spreadsheet, in three steps: the file (and the template to
 * fill in), what each row would do, and what was done. A row for a client
 * that exists only updates it once the office approves that client.
 */
export function ImportClientsDialog({
  phoneCountryCode,
  onClose,
}: {
  phoneCountryCode: string;
  onClose: () => void;
}) {
  const clients = useQuery(api.clients.listAdmin);
  const importBatch = useMutation(api.clients.importBatch);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [approved, setApproved] = useState<ReadonlySet<Id<"clients">>>(new Set());
  const [result, setResult] = useState<Result | null>(null);
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const { saving, error, run } = useSave();

  async function load(file: File) {
    if (!clients) return;
    setReading(true);
    setFileError(null);
    try {
      const preview = previewImport(await readSpreadsheet(file), clients, phoneCountryCode);
      if ("error" in preview) {
        setFileError(preview.error);
      } else {
        setLoaded({ fileName: file.name, rows: preview.rows });
        setApproved(new Set());
      }
    } catch (e) {
      setFileError(errorMessage(e));
    } finally {
      setReading(false);
    }
  }

  async function download() {
    setFileError(null);
    try {
      await downloadTemplateXlsx();
    } catch (e) {
      setFileError(errorMessage(e));
    }
  }

  if (result) {
    return (
      <Modal
        title="Importar clientes"
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Listo
          </button>
        }
      >
        <ul className={styles.importSummary}>
          <li>{plural(result.created, "cliente nuevo agregado", "clientes nuevos agregados")}</li>
          <li>{plural(result.updated, "cliente actualizado", "clientes actualizados")}</li>
          {result.skipped > 0 && (
            <li>{plural(result.skipped, "cliente omitido", "clientes omitidos")} (sin aprobar)</li>
          )}
        </ul>
      </Modal>
    );
  }

  if (!loaded) {
    return (
      <Modal
        title="Importar clientes"
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
        }
      >
        <div className={styles.form}>
          <p className={styles.formIntro}>
            Agrega muchos clientes a la vez desde un Excel. Antes de guardar verás qué se
            agrega y qué cambia.
          </p>

          <section className={styles.importStep}>
            <h3>1. Descarga la plantilla</h3>
            <p className={styles.formIntro}>
              Llena una fila por cliente debajo de los encabezados, sin cambiarlos; la plantilla
              trae instrucciones y un ejemplo. Solo el nombre es obligatorio.
            </p>
            <div className={styles.templateRow}>
              <button type="button" className="btn btn-soft" onClick={() => void download()}>
                Descargar plantilla (.xlsx)
                <DownloadIcon size={16} />
              </button>
            </div>
          </section>

          <section className={styles.importStep}>
            <h3>2. Sube el archivo lleno</h3>
            <label
              className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ""}`}
              aria-disabled={reading || clients === undefined}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files[0];
                if (file && !reading) void load(file);
              }}
            >
              <input
                className={styles.fileInput}
                type="file"
                accept={SPREADSHEET_ACCEPT}
                disabled={reading || clients === undefined}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // The same file can be picked again after fixing it.
                  e.target.value = "";
                  if (file) void load(file);
                }}
              />
              <span className="btn btn-primary">{reading ? "Leyendo…" : "Elegir archivo"}</span>
              <span className={styles.muted}>o arrástralo aquí · Excel (.xlsx)</span>
            </label>
          </section>
          {fileError && <p className="error-text">{fileError}</p>}
        </div>
      </Modal>
    );
  }

  const { rows } = loaded;
  const count = (status: PreviewRow["status"]) => rows.filter((row) => row.status === status).length;
  const updates = rows.filter((row) => row.status === "update");
  const toCreate = count("new");
  const toUpdate = updates.filter((row) => approved.has(row.clientId)).length;
  const total = toCreate + toUpdate;
  const allApproved = updates.length > 0 && toUpdate === updates.length;

  const toggle = (clientId: Id<"clients">, on: boolean) =>
    setApproved((before) => {
      const next = new Set(before);
      if (on) next.add(clientId);
      else next.delete(clientId);
      return next;
    });

  async function save() {
    await run(async () => {
      const sent = rows.flatMap((row) =>
        row.status === "new" || (row.status === "update" && approved.has(row.clientId))
          ? [row.row]
          : [],
      );
      const done = await importBatch({ rows: sent, approved: [...approved] });
      setResult({ ...done, skipped: done.skipped + updates.length - toUpdate });
    });
  }

  return (
    <Modal
      title="Importar clientes"
      wide
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setLoaded(null)}
            disabled={saving}
          >
            Elegir otro archivo
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void save()}
            disabled={saving || total === 0}
          >
            {total === 0 ? "Nada que importar" : `Importar ${plural(total, "cliente", "clientes")}`}
          </button>
        </>
      }
    >
      <p className={styles.formIntro}>
        <strong>{loaded.fileName}</strong>: {plural(toCreate, "nuevo", "nuevos")} ·{" "}
        {plural(updates.length, "ya existe", "ya existen")} · {count("error")} con error ·{" "}
        {count("same")} sin cambios
      </p>
      {updates.length > 0 && (
        <div className={styles.importWarning}>
          <p>
            {updates.length === 1
              ? "Un cliente del archivo ya existe."
              : `${updates.length} clientes del archivo ya existen.`}{" "}
            Revisa sus cambios y aprueba los que quieras actualizar: los demás se dejan como están.
            Las celdas vacías no borran nada.
          </p>
          <label className={styles.checkLabel}>
            <input
              type="checkbox"
              checked={allApproved}
              onChange={(e) =>
                setApproved(e.target.checked ? new Set(updates.map((row) => row.clientId)) : new Set())
              }
            />
            Aprobar todos
          </label>
        </div>
      )}
      <div className={styles.importTableWrap}>
        <table className={`${styles.table} ${styles.importTable}`}>
          <thead>
            <tr>
              <th className={styles.num}>Fila</th>
              <th>Cliente</th>
              <th>Qué pasará</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.line} className={row.status === "error" ? styles.importError : undefined}>
                <td className={`${styles.num} ${styles.muted}`}>{row.line}</td>
                <td>
                  <strong>{row.name || "(sin nombre)"}</strong>
                  {"clientName" in row && row.clientName !== row.name && (
                    <span className={styles.sub}>Guardado como {row.clientName}</span>
                  )}
                </td>
                <td>
                  <RowOutcome
                    row={row}
                    approved={row.status === "update" && approved.has(row.clientId)}
                    onApprove={(on) => row.status === "update" && toggle(row.clientId, on)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {error && <p className="error-text">{error}</p>}
    </Modal>
  );
}

function Changes({ changes }: { changes: Change[] }) {
  return (
    <ul className={styles.changeList}>
      {changes.map((change) => (
        <li key={change.field}>
          <span className={styles.muted}>{FIELD_LABEL[change.field]}:</span>{" "}
          {change.before !== "—" && (
            <>
              <s className={styles.muted}>{change.before}</s> →{" "}
            </>
          )}
          {change.after}
        </li>
      ))}
    </ul>
  );
}

/** What importing one row does: shown with its changes, or why it can't. */
function RowOutcome({
  row,
  approved,
  onApprove,
}: {
  row: PreviewRow;
  approved: boolean;
  onApprove: (on: boolean) => void;
}) {
  switch (row.status) {
    case "error":
      return <span className="error-text">{row.error}</span>;
    case "same":
      return <span className={styles.muted}>Ya existe, sin cambios</span>;
    case "new":
      return (
        <>
          <span className={`${styles.importTag} ${styles.importNew}`}>Nuevo</span>
          {row.changes.length > 0 && <Changes changes={row.changes} />}
        </>
      );
    case "update":
      return (
        <>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={approved} onChange={(e) => onApprove(e.target.checked)} />
            <span className={`${styles.importTag} ${styles.importExists}`}>Ya existe</span>
            Aprobar cambios
          </label>
          <Changes changes={row.changes} />
        </>
      );
  }
}

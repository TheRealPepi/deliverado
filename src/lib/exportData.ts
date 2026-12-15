import type { ConvexReactClient } from "convex/react";
import { strToU8, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import { api } from "../../convex/_generated/api";
import { EXPORT_TABLES } from "../../convex/lib/privacy";
import { fetchPhoto } from "./photos";

// The full export of a company's data (Configuración → Empresa): every row of
// every table, as CSV for Excel and as JSON exactly as stored, plus every
// photo, in one .zip. Built in the browser, page by page (`privacy.exportPage`),
// with the photos fetched like the app shows them (`/foto`).

type Table = (typeof EXPORT_TABLES)[number];
type ExportRow = { row: Record<string, unknown>; photos: { slot: string; url: string }[] };

/** Each table's file name in the export. */
const FILE_NAMES: Record<Table, string> = {
  clients: "clientes",
  clientContacts: "contactos",
  deliveries: "entregas",
  invoiceNumbers: "facturas",
  visits: "visitas",
  routes: "rutas",
  vehicles: "vehiculos",
  reminders: "avisos_de_pago",
  members: "usuarios",
};

/** Photos fetched at once. */
const PARALLEL_PHOTOS = 4;

function csvCell(value: unknown): string {
  if (value === undefined || value === null) return "";
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Rows as CSV: a column per field any row has, objects and lists written as JSON. */
function toCsv(rows: Record<string, unknown>[]): string {
  const columns: string[] = [];
  for (const row of rows) for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key);
  const lines = [columns, ...rows.map((row) => columns.map((column) => row[column]))].map((cells) =>
    cells.map(csvCell).join(","),
  );
  // With a BOM so Excel shows accents correctly.
  return "﻿" + lines.join("\r\n");
}

const extensionOf = (blob: Blob) =>
  blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : blob.type.startsWith("image/") ? "jpg" : "bin";

function readme(companyName: string, exportedAt: Date, missing: string[]): string {
  return [
    `Exportación de datos de ${companyName}`,
    `Generada el ${exportedAt.toLocaleString("es-MX")} desde Deliverado.`,
    "",
    "datos/      Una tabla por archivo, en dos formatos con lo mismo:",
    "            .csv para abrir en Excel, y .json tal como está guardado.",
    "            clientes, contactos, entregas, facturas (número de factura y su entrega),",
    "            visitas, rutas, vehiculos, avisos_de_pago y usuarios.",
    "            _id es el identificador de cada registro; los demás campos que terminan",
    "            en Id apuntan a él (por ejemplo, clientId de una entrega es el _id de su cliente).",
    "            Las fechas y horas que son números están en milisegundos desde el",
    "            1 de enero de 1970 (UTC); las que son texto (AAAA-MM-DD), en la zona",
    "            horaria de la empresa.",
    "fotos/      Las fotos de cada registro, en fotos/<tabla>/<_id>/:",
    "            entregas: mercancia-N, recibe, factura-N (en el orden de las facturas), firma.",
    "            visitas: fachada, tarjeta, resultado.  contactos: tarjeta.",
    "empresa.json  Los datos y la configuración de la empresa (sin llaves ni contraseñas).",
    "",
    missing.length === 0
      ? "Se descargaron todas las fotos."
      : `No se pudieron descargar ${missing.length} fotos (el archivo ya no existe o falló la conexión):\n${missing.join("\n")}`,
    "",
  ].join("\n");
}

/**
 * Builds the export and returns it as a .zip. `onProgress` gets a line saying
 * where it is. `token` is the sign-in token the photos are fetched with.
 */
export async function buildExport(
  convex: ConvexReactClient,
  token: string | null,
  onProgress: (text: string) => void,
): Promise<{ blob: Blob; fileName: string }> {
  const chunks: Uint8Array[] = [];
  let failed: Error | null = null;
  const done = new Promise<void>((resolve, reject) => {
    const zip = new Zip((error, data, final) => {
      if (error) {
        failed = error;
        reject(error);
        return;
      }
      chunks.push(data);
      if (final) resolve();
    });
    void build(zip).then(
      () => zip.end(),
      (error: unknown) => {
        zip.terminate();
        reject(error);
      },
    );
  });

  const companyName = { value: "empresa" };

  async function build(zip: Zip) {
    const add = (name: string, data: Uint8Array, compress = true) => {
      if (failed) throw failed;
      const file = compress ? new ZipDeflate(name, { level: 6 }) : new ZipPassThrough(name);
      zip.add(file);
      file.push(data, true);
    };

    const company = await convex.query(api.companies.get, {});
    companyName.value = company.name;
    add("empresa.json", strToU8(JSON.stringify(company, null, 2)));

    const photos: { path: string; url: string }[] = [];
    for (const table of EXPORT_TABLES) {
      const name = FILE_NAMES[table];
      const rows: ExportRow[] = [];
      let cursor: string | null = null;
      for (;;) {
        onProgress(`Leyendo ${name}… (${rows.length})`);
        const page: { rows: ExportRow[]; cursor: string; done: boolean } = await convex.query(
          api.privacy.exportPage,
          { table, cursor },
        );
        rows.push(...page.rows);
        if (page.done) break;
        cursor = page.cursor;
      }
      const data = rows.map((r) => r.row);
      add(`datos/${name}.csv`, strToU8(toCsv(data)));
      add(`datos/${name}.json`, strToU8(JSON.stringify(data, null, 2)));
      for (const { row, photos: own } of rows) {
        for (const { slot, url } of own) photos.push({ path: `fotos/${name}/${String(row._id)}/${slot}`, url });
      }
    }

    // The photos, a few at a time, each added as soon as it arrives.
    const missing: string[] = [];
    let next = 0;
    let fetched = 0;
    const worker = async () => {
      while (next < photos.length) {
        const { path, url } = photos[next++];
        try {
          const blob = await fetchPhoto(url, token);
          // Already compressed: stored as they are.
          add(`${path}.${extensionOf(blob)}`, new Uint8Array(await blob.arrayBuffer()), false);
        } catch {
          missing.push(path);
        }
        onProgress(`Descargando fotos… ${++fetched} de ${photos.length}`);
      }
    };
    await Promise.all(Array.from({ length: PARALLEL_PHOTOS }, worker));

    add("LEEME.txt", strToU8(readme(company.name, new Date(), missing.sort())));
  }

  await done;
  const day = new Date().toISOString().slice(0, 10);
  const safeName = companyName.value.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    blob: new Blob(chunks as BlobPart[], { type: "application/zip" }),
    fileName: `datos_${safeName || "empresa"}_${day}.zip`,
  };
}

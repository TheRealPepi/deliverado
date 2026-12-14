// Reading and writing spreadsheets for the clients' import. ExcelJS is loaded
// only when the office uses it: it stays out of what the phones download.
import type { DataValidation } from "exceljs";
import { MAX_IMPORT_ROWS, TEMPLATE_COLUMNS } from "./clientImport";
import { downloadBlob } from "./download";

/** A CommonJS package: its exports are its `default`. */
const loadExcelJS = async () => (await import("exceljs")).default;

const TEMPLATE_NAME = "plantilla-clientes";

/** The file type the import takes, for the file picker. */
export const SPREADSHEET_ACCEPT =
  ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const NOT_XLSX = "No se pudo leer el archivo. Sube un Excel (.xlsx).";

/**
 * The cells of an Excel (.xlsx) file as text, row by row from its first row:
 * its "Clientes" sheet, or its first one. Throws if the file isn't an .xlsx.
 */
export async function readSpreadsheet(file: File): Promise<string[][]> {
  if (!/\.xlsx$/i.test(file.name)) throw new Error(NOT_XLSX);
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  try {
    // Refuses what isn't an .xlsx (a zip), such as a CSV renamed to .xlsx.
    await workbook.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new Error(NOT_XLSX);
  }
  const sheet =
    workbook.worksheets.find((s) => s.name.trim().toLowerCase() === "clientes") ?? workbook.worksheets[0];
  if (!sheet) throw new Error("El archivo no tiene ninguna hoja.");

  const table: string[][] = [];
  for (let r = 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const cells: string[] = [];
    for (let c = 1; c <= sheet.columnCount; c++) {
      const cell = row.getCell(c);
      // `text` is what the cell shows: a formula's result, a link's text, a
      // number with all its digits. A merged range's value is in its first cell.
      cells.push(cell.isMerged && cell.master !== cell ? "" : cell.text);
    }
    table.push(cells);
  }
  return table;
}

/** The template's rows, numbered as the spreadsheet numbers them. */
const HELP_ROW = 3;
const EXAMPLE_ROW = 4;
const HEADER_ROW = 5;
const FIRST_DATA_ROW = HEADER_ROW + 1;
const LAST_DATA_ROW = HEADER_ROW + MAX_IMPORT_ROWS;

const BRAND = "FF0E5A4A";
const HELP_FILL = "FFF3F5F4";
const MUTED = "FF5F6B66";

const INSTRUCTIONS =
  `Escribe un cliente por fila, desde la fila ${FIRST_DATA_ROW}, debajo de los encabezados verdes, sin cambiarlos. ` +
  `Solo el Nombre es obligatorio. Las filas 1 a ${EXAMPLE_ROW} son de ayuda y no se importan: ` +
  `la ${HELP_ROW} dice qué escribir en cada columna y la ${EXAMPLE_ROW} es un ejemplo. ` +
  "En Tipo elige de la lista. Si un cliente ya existe, una celda vacía no borra lo que tiene.";

/** Columns with phone numbers: kept as text, so Excel doesn't drop a "+" or a leading zero. */
const TEXT_COLUMNS = new Set(["phone", "whatsapp"]);

type DataValidations = { add(address: string, validation: DataValidation): void };

/** A column wide enough for its header and example, and for its help in about six lines. */
const widthOf = (column: (typeof TEMPLATE_COLUMNS)[number]) =>
  Math.max(16, column.header.length + 4, column.example.length + 4, Math.ceil(column.help.length / 6));

/** The dropdown of a column that only takes some values. */
function validationOf(column: (typeof TEMPLATE_COLUMNS)[number]): DataValidation | null {
  if (!column.options) return null;
  return {
    type: "list",
    allowBlank: true,
    formulae: [`"${column.options.join(",")}"`],
    showErrorMessage: true,
    errorStyle: "stop",
    errorTitle: column.header,
    error: `Elige de la lista: ${column.options.join(", ")}.`,
  };
}

/**
 * The template to fill in, as an .xlsx file: a "Clientes" sheet with the
 * instructions, what to write in each column and an example above the
 * headers, which the import skips, and a dropdown where only some values go.
 */
export async function templateXlsx(): Promise<ArrayBuffer> {
  const ExcelJS = await loadExcelJS();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Clientes", {
    views: [{ state: "frozen", ySplit: HEADER_ROW, activeCell: `A${FIRST_DATA_ROW}` }],
  });
  const lastColumn = TEMPLATE_COLUMNS.length;
  const widths = TEMPLATE_COLUMNS.map(widthOf);
  widths.forEach((width, i) => {
    sheet.getColumn(i + 1).width = width;
  });

  sheet.mergeCells(1, 1, 1, lastColumn);
  const title = sheet.getCell(1, 1);
  title.value = "Plantilla para importar clientes";
  title.font = { bold: true, size: 14, color: { argb: BRAND } };
  sheet.getRow(1).height = 24;

  sheet.mergeCells(2, 1, 2, lastColumn);
  const instructions = sheet.getCell(2, 1);
  instructions.value = INSTRUCTIONS;
  instructions.alignment = { wrapText: true, vertical: "top" };
  sheet.getRow(2).height = 48;

  const helpRow = sheet.getRow(HELP_ROW);
  const exampleRow = sheet.getRow(EXAMPLE_ROW);
  const headerRow = sheet.getRow(HEADER_ROW);
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
  TEMPLATE_COLUMNS.forEach((column, i) => {
    const help = helpRow.getCell(i + 1);
    help.value = column.help;
    help.font = { size: 9, color: { argb: MUTED } };
    help.alignment = { wrapText: true, vertical: "top" };
    help.fill = fill(HELP_FILL);

    const example = exampleRow.getCell(i + 1);
    example.value = column.example;
    example.font = { italic: true, color: { argb: MUTED } };
    example.fill = fill(HELP_FILL);

    const header = headerRow.getCell(i + 1);
    header.value = column.header;
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = fill(BRAND);
  });
  // Tall enough for the longest help, at about one letter per unit of width.
  const helpLines = Math.max(...TEMPLATE_COLUMNS.map((column, i) => Math.ceil(column.help.length / widths[i])));
  helpRow.height = helpLines * 12 + 6;
  headerRow.height = 20;

  // In exceljs but not in its types.
  const validations = (sheet as unknown as { dataValidations: DataValidations }).dataValidations;
  TEMPLATE_COLUMNS.forEach((column, i) => {
    const validation = validationOf(column);
    if (validation) {
      // One rule for the column's range: exceljs's merging of rules set cell
      // by cell sorts "B10" before "B6", and writes ranges Excel finds overlapping.
      const letter = sheet.getColumn(i + 1).letter;
      validations.add(`${letter}${FIRST_DATA_ROW}:${letter}${LAST_DATA_ROW}`, validation);
    }
    if (TEXT_COLUMNS.has(column.key)) {
      for (let row = FIRST_DATA_ROW; row <= LAST_DATA_ROW; row++) sheet.getCell(row, i + 1).numFmt = "@";
    }
  });

  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function downloadTemplateXlsx() {
  const bytes = await templateXlsx();
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  downloadBlob(new Blob([bytes], { type }), `${TEMPLATE_NAME}.xlsx`);
}

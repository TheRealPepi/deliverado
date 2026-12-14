import ExcelJS from "exceljs";
import JSZip from "jszip";
import { expect, test } from "vitest";
import { IMPORT_COLUMNS, previewImport, TEMPLATE_COLUMNS } from "./clientImport";
import { readSpreadsheet, templateXlsx } from "./spreadsheet";

const HEADERS = IMPORT_COLUMNS.map((column) => column.header);

test("an Excel file is read from its Clientes sheet, each cell as it shows", async () => {
  const workbook = new ExcelJS.Workbook();
  workbook.addWorksheet("Instrucciones").getCell("A1").value = "Léeme";
  const sheet = workbook.addWorksheet("Clientes");
  sheet.mergeCells("A1:E1");
  sheet.getCell("A1").value = "Clientes de Cozumel";
  sheet.getRow(3).values = ["Nombre", "Teléfono", "WhatsApp", "Correo", "Días de crédito"];
  sheet.getRow(4).values = [
    "Hotel Cozumél",
    9871234567,
    529877654321,
    // Excel turns a typed email into a link.
    { text: "pagos@hotel.mx", hyperlink: "mailto:pagos@hotel.mx" },
    { formula: "15*2", result: 30 },
  ];
  const bytes = (await workbook.xlsx.writeBuffer()) as ArrayBuffer;

  // Rows keep the sheet's numbering, blank ones included; a merged title only in its first cell.
  expect(await readSpreadsheet(new File([bytes], "clientes.xlsx"))).toEqual([
    ["Clientes de Cozumel", "", "", "", ""],
    ["", "", "", "", ""],
    ["Nombre", "Teléfono", "WhatsApp", "Correo", "Días de crédito"],
    ["Hotel Cozumél", "9871234567", "529877654321", "pagos@hotel.mx", "30"],
  ]);
});

test("a CSV is refused, also when renamed to .xlsx", async () => {
  const text = `${HEADERS.slice(0, 2).join(",")}\r\nHotel Cozumél,Cliente\r\n`;
  await expect(readSpreadsheet(new File([text], "clientes.csv", { type: "text/csv" }))).rejects.toThrow(
    "Sube un Excel (.xlsx)",
  );
  await expect(readSpreadsheet(new File([text], "clientes.xlsx"))).rejects.toThrow("Sube un Excel (.xlsx)");
});

test("a file that isn't a spreadsheet is refused", async () => {
  await expect(readSpreadsheet(new File([new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])], "x.xlsx"))).rejects.toThrow(
    "No se pudo leer el archivo",
  );
});

const TEMPLATE_HEADERS = TEMPLATE_COLUMNS.map((column) => column.header);
const columnLetter = (key: string) =>
  String.fromCharCode(65 + TEMPLATE_COLUMNS.findIndex((column) => column.key === key));

const NO_ROWS = { error: "El archivo no tiene clientes debajo de los encabezados." };

test("the Excel template's instructions and example, above the headers, are not imported", async () => {
  const table = await readSpreadsheet(new File([await templateXlsx()], "plantilla-clientes.xlsx"));
  expect(table[4]).toEqual(TEMPLATE_HEADERS);
  expect(previewImport(table, [], "52")).toEqual(NO_ROWS);
});

test("the template has only the main columns, without notes or payment reminders", () => {
  expect(TEMPLATE_HEADERS).toEqual([
    "Nombre",
    "Tipo",
    "Nombre de contacto principal",
    "Teléfono",
    "Dirección",
    "Correo",
    "WhatsApp",
  ]);
});

test("the Excel template's dropdown is one rule for its column, without overlapping", async () => {
  const zip = await JSZip.loadAsync(await templateXlsx());
  const xml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
  const ranges = [...xml.matchAll(/<dataValidation [^>]*sqref="([^"]+)"/g)];
  expect(ranges.map((match) => match[1])).toEqual([`${columnLetter("type")}6:${columnLetter("type")}1005`]);
});

test("the Excel template has a dropdown for Tipo, and filled in, its rows are imported", async () => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await templateXlsx());
  const sheet = workbook.getWorksheet("Clientes")!;

  const tipo = columnLetter("type");
  for (const row of [6, 1005]) {
    expect(sheet.getCell(`${tipo}${row}`).dataValidation).toMatchObject({
      type: "list",
      formulae: ['"Cliente,Prospecto"'],
    });
  }

  sheet.getCell("A6").value = "Hotel Cozumél";
  sheet.getCell(`${tipo}6`).value = "Prospecto";
  sheet.getCell(`${columnLetter("contactName")}6`).value = "Ana López";
  sheet.getCell(`${columnLetter("phone")}6`).value = "+52 987 123 4567";
  const filled = (await workbook.xlsx.writeBuffer()) as ArrayBuffer;

  const preview = previewImport(await readSpreadsheet(new File([filled], "clientes.xlsx")), [], "52");
  expect(preview).toMatchObject({
    rows: [{ line: 6, name: "HOTEL COZUMÉL", status: "new", row: { prospect: true, contactName: "Ana López" } }],
  });
});

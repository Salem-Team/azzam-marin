import { downloadBlob } from "@/lib/download-blob";
import type { DocumentExportModel } from "@/lib/document-export-model";

function xmlEscape(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cellXml(value: string | number | null | undefined): string {
  if (value == null || value === "") {
    return `<Cell><Data ss:Type="String"></Data></Cell>`;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return `<Cell><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  const text = String(value);
  const asNumber = Number(text.replace(/,/g, ""));
  if (text.trim() !== "" && Number.isFinite(asNumber) && /^-?\d+(\.\d+)?$/.test(text.replace(/,/g, ""))) {
    return `<Cell><Data ss:Type="Number">${asNumber}</Data></Cell>`;
  }
  return `<Cell><Data ss:Type="String">${xmlEscape(text)}</Data></Cell>`;
}

/**
 * SpreadsheetML (.xls) — opens natively in Microsoft Excel / LibreOffice
 * with bilingual headers and no extra npm dependency.
 */
export function buildDocumentExcelXml(model: DocumentExportModel): string {
  const headerRow = model.columns
    .map((col) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${xmlEscape(col.label)}</Data></Cell>`)
    .join("");

  const dataRows = model.rows
    .map((row) => {
      const cells = model.columns
        .map((col) => cellXml(row.cells[col.key]))
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("\n");

  const metaRows = model.meta
    .map(
      (field) =>
        `<Row><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">${xmlEscape(field.label)}</Data></Cell><Cell><Data ss:Type="String">${xmlEscape(field.value)}</Data></Cell></Row>`,
    )
    .join("\n");

  const totalRows =
    model.totals
      ?.map(
        (t) =>
          `<Row><Cell ss:StyleID="MetaLabel"><Data ss:Type="String">${xmlEscape(t.label)}</Data></Cell><Cell><Data ss:Type="String">${xmlEscape(t.value)}</Data></Cell></Row>`,
      )
      .join("\n") ?? "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Header">
   <Font ss:Bold="1" ss:Color="#012652"/>
   <Interior ss:Color="#D8E5F3" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="MetaLabel">
   <Font ss:Bold="1" ss:Color="#60758F"/>
  </Style>
  <Style ss:ID="Title">
   <Font ss:Bold="1" ss:Size="14" ss:Color="#012652"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="AZZAM">
  <Table>
   <Row><Cell ss:StyleID="Title"><Data ss:Type="String">${xmlEscape(model.title)}</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">${xmlEscape(model.kindLabel)}${model.statusLabel ? ` · ${xmlEscape(model.statusLabel)}` : ""}</Data></Cell></Row>
   <Row></Row>
   ${metaRows}
   <Row></Row>
   <Row>${headerRow}</Row>
   ${dataRows}
   <Row></Row>
   ${totalRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

export function downloadDocumentExcel(model: DocumentExportModel): void {
  const xml = buildDocumentExcelXml(model);
  downloadBlob(
    new Blob([xml], { type: "application/vnd.ms-excel;charset=utf-8" }),
    `${model.fileStem}.xls`,
  );
}

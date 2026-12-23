// Escribe un Excel (.xlsx) de una hoja con fórmulas. Cada fórmula lleva también su resultado ya calculado:
// así los números se ven aunque el archivo se abra en Vista protegida o en el celular, donde Excel no recalcula.
import { strToU8, zipSync } from "fflate";

// Índices de los estilos definidos en `estilos`
export const E = { normal: 0, titulo: 1, etiqueta: 2, encabezado: 3, partida: 4, texto: 5, cantidad: 6, dinero: 7, subTexto: 8, subDinero: 9, totalTexto: 10, totalDinero: 11 } as const;
export type Celda = { v: string | number; f?: string; s?: number } | null; // f = fórmula sin el "="
export type Fila = { celdas: Celda[]; unir?: [number, number]; alto?: number }; // unir = columnas a combinar, contando desde 0

// Quita los caracteres de control que hacen que Excel marque el archivo como dañado
const esc = (t: string) => t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const col = (i: number) => String.fromCharCode(65 + i);
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const estilos = `${XML}<styleSheet xmlns="${NS}"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="165" formatCode="#,##0.00##"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="16"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E2530"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F3F5"/></patternFill></fill></fills>
<borders count="3"><border/><border><left/><right/><top/><bottom style="thin"><color rgb="FFD5D9DE"/></bottom></border><border><left/><right/><top style="thin"><color rgb="FF1E2530"/></top><bottom/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">${([
  [0, 0, 0, 0, 'vertical="top" wrapText="1"'], [0, 2, 0, 0, ""], [0, 1, 0, 0, 'vertical="top"'], [0, 3, 2, 0, 'horizontal="center" vertical="center"'], [0, 1, 3, 0, ""],
  [0, 0, 0, 1, 'vertical="top" wrapText="1"'], [165, 0, 0, 1, 'vertical="top"'], [164, 0, 0, 1, 'vertical="top"'],
  [0, 1, 0, 0, 'horizontal="right"'], [164, 1, 0, 2, ""], [0, 1, 3, 0, 'horizontal="right"'], [164, 1, 3, 2, ""],
] as const).map(([n, f, r, b, a]) => `<xf numFmtId="${n}" fontId="${f}" fillId="${r}" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${a}/></xf>`).join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// encabezado = número de fila que se queda fija al bajar y se repite en cada hoja impresa
export function crearXlsx({ hoja, anchos, filas, encabezado }: { hoja: string; anchos: number[]; filas: Fila[]; encabezado: number }) {
  const nombre = hoja.replace(/[\\/?*[\]:']/g, " ").slice(0, 31);
  // Excel no acepta filas de más de 409 puntos de alto
  const cuerpo = filas.map(({ celdas, alto }, i) => `<row r="${i + 1}"${alto ? ` ht="${Math.min(409, alto)}" customHeight="1"` : ""}>${celdas.map((c, k) => {
    if (!c) return "";
    const r = `r="${col(k)}${i + 1}" s="${c.s ?? 0}"`;
    return typeof c.v === "number" ? `<c ${r}>${c.f ? `<f>${esc(c.f)}</f>` : ""}<v>${c.v}</v></c>` : `<c ${r} t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
  }).join("")}</row>`).join("");
  const unidas = filas.flatMap(({ unir: u }, i) => (u ? [`<mergeCell ref="${col(u[0])}${i + 1}:${col(u[1])}${i + 1}"/>`] : []));
  const archivos = {
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="${esc(nombre)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${esc(nombre)}'!$${encabezado}:$${encabezado}</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    "xl/_rels/workbook.xml.rels": `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": estilos,
    "xl/worksheets/sheet1.xml": `${XML}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${encabezado}" topLeftCell="A${encabezado + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join("")}</cols><sheetData>${cuerpo}</sheetData>${unidas.length ? `<mergeCells count="${unidas.length}">${unidas.join("")}</mergeCells>` : ""}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(archivos).map(([k, v]) => [k, strToU8(v)])));
}

import ExcelJS from 'exceljs';
import { buildProjectExportRows, type Cell, type ProjectExportData } from './project-export.csv.js';

const SHEET_NAME = 'Exportação';
const MIN_WIDTH = 12;
const MAX_WIDTH = 48;
const LINE_HEIGHT = 15;
const TITLE_FILL = 'FFD9E2F3';
const HEADER_FILL = 'FFEDEDED';
const BORDER_COLOR = 'FFBFBFBF';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } },
};

function textLength(cell: Cell | undefined): number {
  return cell === null || cell === undefined ? 0 : String(cell).length;
}

/** Largura pelo maior texto da coluna fora dos títulos de seção, que se estendem pelas colunas vazias. */
function columnWidths(rows: readonly Cell[][], titleRows: ReadonlySet<number>): number[] {
  const widest = Math.max(1, ...rows.map((row) => row.length));
  return Array.from({ length: widest }, (_, column) => {
    const longest = Math.max(
      0,
      ...rows.map((row, index) => (titleRows.has(index) ? 0 : textLength(row[column]))),
    );
    return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, longest + 2));
  });
}

/**
 * Planilha XLSX com as mesmas linhas do CSV (RF38, CA-13.1), que abre no Excel, no LibreOffice e no
 * Google Planilhas. Os números ficam como número, e o texto, como texto: nenhuma célula é fórmula.
 */
export async function buildProjectExportXlsx(data: ProjectExportData): Promise<Buffer> {
  const { rows, titleRows, headerRows } = buildProjectExportRows(data);
  const titles = new Set(titleRows);
  const headers = new Set(headerRows);
  const workbook = new ExcelJS.Workbook();
  workbook.created = data.geradoEm;
  const sheet = workbook.addWorksheet(SHEET_NAME);

  const widths = columnWidths(rows, titles);
  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });

  rows.forEach((cells, index) => {
    const row = sheet.addRow(cells.map((cell) => cell ?? undefined));
    if (titles.has(index)) {
      row.font = { bold: true, size: 12 };
      row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TITLE_FILL } };
      return;
    }
    if (cells.length === 0) return;
    let lines = 1;
    cells.forEach((cell, column) => {
      const target = row.getCell(column + 1);
      const numeric = typeof cell === 'number';
      target.alignment = {
        vertical: 'top',
        wrapText: true,
        horizontal: numeric ? 'right' : 'left',
      };
      target.border = THIN_BORDER;
      if (headers.has(index)) {
        target.font = { bold: true };
        target.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
        target.alignment = { vertical: 'middle', wrapText: true, horizontal: 'left' };
      }
      lines = Math.max(lines, Math.ceil(textLength(cell) / ((widths[column] ?? MIN_WIDTH) - 1)));
    });
    row.height = lines * LINE_HEIGHT + 3;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

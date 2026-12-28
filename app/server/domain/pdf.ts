// Contract PDF (AC-ORD-11). DejaVu is embedded because standard PDF fonts lack Czech glyphs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { PDFDocument, rgb, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { formatDate } from '../../shared/format.ts';

const require = createRequire(import.meta.url);
const regular = readFileSync(require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'));
const bold = readFileSync(require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'));

export type ContractData = {
  number: string;
  clientName: string;
  clientRc: string;
  clientAddress: string;
  lines: { label: string; value: string }[];
  completedAt: string;
  signature: [number, number][][];
};

// Fits the tablet strokes (canvas coordinates, y down) into a box on the page (y up).
function drawSignature(page: PDFPage, strokes: [number, number][][], x: number, y: number, w: number, h: number) {
  page.drawRectangle({ x, y, width: w, height: h, borderColor: rgb(0.75, 0.78, 0.84), borderWidth: 0.8 });
  const pts = strokes.flat();
  if (!pts.length) return;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min((w - 16) / Math.max(maxX - minX, 1), (h - 16) / Math.max(maxY - minY, 1), 1);
  const ox = x + 8 + ((w - 16) - (maxX - minX) * scale) / 2;
  const oy = y + h - 8 - ((h - 16) - (maxY - minY) * scale) / 2;
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i++) {
      page.drawLine({
        start: { x: ox + (stroke[i - 1][0] - minX) * scale, y: oy - (stroke[i - 1][1] - minY) * scale },
        end: { x: ox + (stroke[i][0] - minX) * scale, y: oy - (stroke[i][1] - minY) * scale },
        thickness: 1.4,
        color: rgb(0.04, 0.15, 0.27),
      });
    }
  }
}

export async function contractPdf(data: ContractData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Smlouva ${data.number}`);
  doc.setAuthor('Barkleys');
  const font = await doc.embedFont(regular, { subset: true });
  const fontBold = await doc.embedFont(bold, { subset: true });
  const page = doc.addPage([595, 842]);
  const navy = rgb(0.04, 0.15, 0.27);
  let y = 780;
  const text = (s: string, size = 11, f = font, color = rgb(0.1, 0.1, 0.1)) => {
    page.drawText(s, { x: 60, y, size, font: f, color });
    y -= size + 10;
  };

  text('Barkleys', 24, fontBold, navy);
  text('Smlouva o poskytnutí bankovního produktu', 14, fontBold);
  y -= 10;
  text(`Číslo objednávky: ${data.number}`);
  text(`Klient: ${data.clientName}`);
  text(`Rodné číslo: ${data.clientRc}`);
  text(`Adresa: ${data.clientAddress}`);
  y -= 10;
  for (const line of data.lines) text(`${line.label}: ${line.value}`);
  y -= 20;
  text(`Datum uzavření: ${formatDate(data.completedAt)}`);
  y -= 4;
  text('Podpis klienta:', 11, fontBold);
  drawSignature(page, data.signature, 60, y - 110, 260, 110);
  y -= 130;
  text('Podepsáno elektronicky na podpisovém tabletu Barkleys Sign.', 9);
  return doc.save();
}

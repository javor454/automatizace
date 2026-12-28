// Contract PDF (AC-ORD-11). DejaVu is embedded because standard PDF fonts lack Czech glyphs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { PDFDocument, rgb } from 'pdf-lib';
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
};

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
  text('Podepsáno elektronicky na podpisovém tabletu Barkleys Sign.', 9);
  return doc.save();
}

import { fileName, reportForm } from './layout.js';

// Builds the downloads. Each library loads only when the tutor asks for that file.
const VIOLET = [0.357, 0.255, 0.776];

// The standard PDF fonts cover Western European text; anything else becomes a close stand-in.
export const winAnsi = (value) => String(value)
  .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
  .replace(/[^\n\x20-\x7E\u00A0-\u00FF]/g, '');

export async function reportPdf(report) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const form = reportForm(report);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${form.title} - ${report.student}`);
  const regular = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const width = 612, height = 792, margin = 56, inner = width - margin * 2;
  const ink = rgb(0.06, 0.09, 0.16), muted = rgb(0.35, 0.39, 0.46), accent = rgb(...VIOLET), line = rgb(0.88, 0.9, 0.93);
  let page = pdf.addPage([width, height]), y = height - margin;
  const room = (needed) => { if (y - needed < margin) { page = pdf.addPage([width, height]); y = height - margin; } };
  const wrap = (value, font, size, max) => {
    const out = [];
    for (const paragraph of winAnsi(value).split('\n')) {
      let current = '';
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) <= max || !current) current = next; else { out.push(current); current = word; }
      }
      out.push(current);
    }
    return out;
  };
  const write = (value, { font = regular, size = 11, color = ink, x = margin, max = inner, gap = 4 } = {}) => {
    for (const row of wrap(value, font, size, max)) { room(size + gap); page.drawText(row, { x, y: y - size, size, font, color }); y -= size + gap; }
  };

  write(form.title, { font: bold, size: 24, color: accent, gap: 6 });
  write(form.period, { size: 11, color: muted });
  y -= 6; page.drawRectangle({ x: margin, y, width: inner, height: 2, color: accent }); y -= 16;
  for (const [label, value] of form.details) {
    room(18);
    page.drawText(winAnsi(label), { x: margin, y: y - 11, size: 11, font: bold, color: muted });
    const before = y; write(value, { x: margin + 130, max: inner - 130 }); y = Math.min(y, before - 15);
  }
  const heading = (value) => { y -= 12; room(40); write(value, { font: bold, size: 14, color: accent, gap: 8 }); };
  if (form.skills.length) {
    heading('Skills');
    for (const [name, level] of form.skills) {
      room(22);
      page.drawText(winAnsi(name), { x: margin, y: y - 11, size: 11, font: regular, color: ink });
      page.drawText(winAnsi(level), { x: margin + inner - bold.widthOfTextAtSize(winAnsi(level), 11), y: y - 11, size: 11, font: bold, color: ink });
      page.drawRectangle({ x: margin, y: y - 17, width: inner, height: 0.75, color: line });
      y -= 22;
    }
  }
  for (const section of form.sections) {
    heading(section.label);
    if (section.list) for (const item of section.value) {
      room(16); page.drawText('-', { x: margin + 4, y: y - 11, size: 11, font: bold, color: accent });
      write(item, { x: margin + 18, max: inner - 18 }); y -= 3;
    } else write(section.value, { gap: 5 });
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

export async function reportDocx(report) {
  const { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import('docx');
  const form = reportForm(report);
  const accent = '5B41C6', none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const heading = (value) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 }, children: [new TextRun({ text: value, bold: true, color: accent, size: 28 })] });
  const cell = (value, { bold = false, align } = {}) => new TableCell({ borders: { top: none, left: none, right: none, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' } }, children: [new Paragraph({ alignment: align, spacing: { before: 60, after: 60 }, children: [new TextRun({ text: value, bold })] })] });
  const table = (rows, { boldFirst = false, alignLast } = {}) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rows.map(([a, b]) => new TableRow({ children: [cell(a, { bold: boldFirst }), cell(b, { bold: !boldFirst, align: alignLast })] })) });
  const children = [
    new Paragraph({ children: [new TextRun({ text: form.title, bold: true, color: accent, size: 48 })] }),
    new Paragraph({ spacing: { after: 200 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: accent, space: 6 } }, children: [new TextRun({ text: form.period, color: '5A6475' })] }),
    table(form.details, { boldFirst: true }),
  ];
  if (form.skills.length) children.push(heading('Skills'), table(form.skills, { alignLast: AlignmentType.RIGHT }));
  for (const section of form.sections) {
    children.push(heading(section.label));
    if (section.list) for (const item of section.value) children.push(new Paragraph({ bullet: { level: 0 }, spacing: { after: 80 }, children: [new TextRun(item)] }));
    else for (const part of section.value.split('\n').filter(Boolean)) children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun(part)] }));
  }
  const doc = new Document({ title: `${form.title} - ${report.student}`, styles: { default: { document: { run: { font: 'Calibri', size: 22, color: '0F172A' } } } }, sections: [{ children }] });
  return Packer.toBlob(doc);
}

// Hands a finished file to the browser as a download. Invoices use this too.
export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function downloadReport(report, kind) {
  saveFile(kind === 'docx' ? await reportDocx(report) : await reportPdf(report), fileName(report, kind));
}

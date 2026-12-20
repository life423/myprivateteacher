import { invoiceFileName, invoiceForm } from './layout.js';
import { saveFile, winAnsi } from '../reports/exporters.js';

// Invoice downloads, built the same way as progress reports: each library loads only when asked.
const VIOLET = [0.357, 0.255, 0.776];

export async function invoicePdf(invoice) {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const form = invoiceForm(invoice);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${form.title} ${form.number} - ${invoice.recipientName}`);
  const regular = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const width = 612, height = 792, margin = 56, inner = width - margin * 2;
  const ink = rgb(0.06, 0.09, 0.16), muted = rgb(0.35, 0.39, 0.46), accent = rgb(...VIOLET), rule = rgb(0.88, 0.9, 0.93);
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
  const text = (value, { font = regular, size = 11, color = ink, x = margin, max = inner, gap = 4 } = {}) => {
    for (const row of wrap(value, font, size, max)) { room(size + gap); page.drawText(row, { x, y: y - size, size, font, color }); y -= size + gap; }
  };
  const right = (value, xRight, rowY, { font = regular, size = 11, color = ink } = {}) => {
    const shown = winAnsi(value); page.drawText(shown, { x: xRight - font.widthOfTextAtSize(shown, size), y: rowY, size, font, color });
  };

  // Heading: title and number on the left, status on the right.
  const top = y;
  text(form.title, { font: bold, size: 26, color: accent, gap: 6 });
  text(form.number, { size: 11, color: muted });
  right(form.status, margin + inner, top - 14, { font: bold, size: 11, color: muted });
  y -= 6; page.drawRectangle({ x: margin, y, width: inner, height: 2, color: accent }); y -= 18;

  // From and Bill to, side by side.
  const half = inner / 2 - 12, start = y;
  const column = (label, rows, x) => {
    y = start; text(label.toUpperCase(), { font: bold, size: 9, color: muted, x, max: half, gap: 6 });
    rows.forEach((row, index) => text(row, { font: index === 0 ? bold : regular, size: index === 0 ? 12 : 10.5, color: index === 0 ? ink : muted, x, max: half, gap: 4 }));
    return y;
  };
  const leftEnd = column('From', form.from, margin), rightEnd = column('Bill to', form.billTo, margin + inner / 2 + 12);
  y = Math.min(leftEnd, rightEnd) - 14;

  // Dates.
  room(40);
  page.drawRectangle({ x: margin, y, width: inner, height: 0.75, color: rule });
  form.dates.forEach(([label, value], index) => {
    const x = margin + index * (inner / 2);
    page.drawText(winAnsi(label), { x, y: y - 16, size: 9.5, font: regular, color: muted });
    page.drawText(winAnsi(value), { x, y: y - 30, size: 11, font: bold, color: ink });
  });
  y -= 42; page.drawRectangle({ x: margin, y, width: inner, height: 0.75, color: rule }); y -= 18;

  // Line items.
  const qtyX = margin + inner * 0.62, priceX = margin + inner * 0.8, amountX = margin + inner, descMax = inner * 0.56;
  room(24);
  page.drawText(winAnsi(form.head[0]), { x: margin, y: y - 10, size: 9.5, font: bold, color: muted });
  right(form.head[1], qtyX, y - 10, { font: bold, size: 9.5, color: muted });
  right(form.head[2], priceX, y - 10, { font: bold, size: 9.5, color: muted });
  right(form.head[3], amountX, y - 10, { font: bold, size: 9.5, color: muted });
  y -= 16; page.drawRectangle({ x: margin, y, width: inner, height: 1, color: rule }); y -= 6;
  for (const [description, quantity, price, amount] of form.lines) {
    const rows = wrap(description, regular, 10.5, descMax);
    room(rows.length * 14 + 10);
    const rowTop = y - 11;
    rows.forEach((row, index) => page.drawText(row, { x: margin, y: rowTop - index * 14, size: 10.5, font: regular, color: ink }));
    right(quantity, qtyX, rowTop, { size: 10.5 });
    right(price, priceX, rowTop, { size: 10.5 });
    right(amount, amountX, rowTop, { font: bold, size: 10.5 });
    y -= rows.length * 14 + 6; page.drawRectangle({ x: margin, y, width: inner, height: 0.5, color: rule }); y -= 6;
  }

  // Totals, right aligned.
  y -= 8;
  const labelX = margin + inner * 0.55;
  for (const [label, value] of form.totals) { room(18); page.drawText(winAnsi(label), { x: labelX, y: y - 11, size: 10.5, font: regular, color: ink }); right(value, amountX, y - 11, { size: 10.5 }); y -= 18; }
  room(30); page.drawRectangle({ x: labelX, y: y - 2, width: amountX - labelX, height: 1, color: ink }); y -= 8;
  page.drawText(winAnsi(form.due[0]), { x: labelX, y: y - 13, size: 13, font: bold, color: ink }); right(form.due[1], amountX, y - 13, { font: bold, size: 13 }); y -= 26;

  if (form.notes) { y -= 14; text(form.notes, { size: 10.5, color: muted, gap: 5 }); }
  if (form.payLink) { y -= 10; text(`Pay online: ${form.payLink}`, { size: 9.5, color: accent }); }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

export async function invoiceDocx(invoice) {
  const { AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } = await import('docx');
  const form = invoiceForm(invoice);
  const accent = '5B41C6', grey = '5A6475', none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const borders = (bottom = { style: BorderStyle.SINGLE, size: 4, color: 'E2E8F0' }) => ({ top: none, left: none, right: none, bottom });
  const para = (value, { bold = false, color, size, align, after = 40 } = {}) => new Paragraph({ alignment: align, spacing: { before: 40, after }, children: [new TextRun({ text: value, bold, color, size })] });
  const cell = (children, { width, bottom } = {}) => new TableCell({ borders: borders(bottom), width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined, children });
  const party = (label, rows) => [para(label.toUpperCase(), { bold: true, color: grey, size: 18 }), ...rows.map((row, index) => para(row, { bold: index === 0, color: index === 0 ? undefined : grey }))];
  const plain = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };

  const heading = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [
    cell([para(form.title, { bold: true, color: accent, size: 52, after: 0 }), para(form.number, { color: grey })], { width: 70, bottom: { style: BorderStyle.SINGLE, size: 12, color: accent } }),
    cell([para(form.status, { bold: true, color: grey, align: AlignmentType.RIGHT })], { width: 30, bottom: { style: BorderStyle.SINGLE, size: 12, color: accent } }),
  ] })] });
  const parties = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: [cell(party('From', form.from), { width: 50, bottom: plain }), cell(party('Bill to', form.billTo), { width: 50, bottom: plain })] })] });
  const dates = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: form.dates.map(([label, value]) => cell([para(label, { color: grey, size: 19, after: 0 }), para(value, { bold: true })], { width: 50 })) })] });
  const widths = [52, 12, 18, 18];
  const row = (values, { bold = false, header = false } = {}) => new TableRow({ tableHeader: header, children: values.map((value, index) => cell([para(value, { bold: bold || (index === 3 && !header), color: header ? grey : undefined, size: header ? 19 : undefined, align: index ? AlignmentType.RIGHT : AlignmentType.LEFT })], { width: widths[index] })) });
  const items = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [row(form.head, { header: true }), ...form.lines.map((values) => row(values))] });
  const totalRow = ([label, value], strong = false) => new TableRow({ children: [cell([para('')], { width: 52, bottom: plain }), cell([para(label, { bold: strong, size: strong ? 26 : undefined })], { width: 30, bottom: strong ? { style: BorderStyle.SINGLE, size: 4, color: '0F172A' } : plain }), cell([para(value, { bold: strong, size: strong ? 26 : undefined, align: AlignmentType.RIGHT })], { width: 18, bottom: strong ? { style: BorderStyle.SINGLE, size: 4, color: '0F172A' } : plain })] });
  const totals = new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [...form.totals.map((pair) => totalRow(pair)), totalRow(form.due, true)] });
  const space = () => new Paragraph({ spacing: { after: 160 }, children: [] });

  const children = [heading, space(), parties, space(), dates, space(), items, space(), totals];
  if (form.notes) children.push(space(), ...form.notes.split('\n').filter(Boolean).map((part) => para(part, { color: grey, after: 100 })));
  if (form.payLink) children.push(space(), para(`Pay online: ${form.payLink}`, { color: accent, size: 19 }));
  const doc = new Document({ title: `${form.title} ${form.number} - ${invoice.recipientName}`, styles: { default: { document: { run: { font: 'Calibri', size: 22, color: '0F172A' } } } }, sections: [{ children }] });
  return Packer.toBlob(doc);
}

export async function downloadInvoice(invoice, kind) {
  saveFile(kind === 'docx' ? await invoiceDocx(invoice) : await invoicePdf(invoice), invoiceFileName(invoice, kind));
}

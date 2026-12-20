import { formatInvoiceMoney as money } from '../../shared/invoices.js';

// The fixed form every invoice download takes, used by the PDF and the Word file.
export const statusLabels = { draft: 'Draft', issuing: 'Finalizing…', issued: 'Unpaid', overdue: 'Overdue', 'partially-paid': 'Part paid', paid: 'Paid', void: 'Void', voiding: 'Voiding…', refunded: 'Refunded', 'partially-refunded': 'Part refunded', disputed: 'Disputed', 'refund-pending': 'Refund pending', settled: 'Settled' };
const dateLabel = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export function invoiceForm(invoice) {
  const cash = (cents) => money(cents, invoice.currency);
  const status = invoice.status || invoice.state;
  const paid = invoice.paidCents || 0, overpaid = Math.max(0, paid - invoice.totalCents);
  const voided = invoice.state === 'void';
  return {
    title: 'Invoice',
    number: invoice.number || 'Draft invoice',
    status: statusLabels[status] || status || '',
    from: [invoice.senderName, invoice.senderDetails].filter(Boolean),
    billTo: [invoice.recipientName, invoice.recipientEmail, invoice.recipientAddress, invoice.studentName ? `Student: ${invoice.studentName}` : ''].filter(Boolean),
    dates: [['Invoice date', dateLabel(invoice.issueDate)], ['Due date', dateLabel(invoice.dueDate)]],
    head: ['Description', 'Qty', 'Price', 'Amount'],
    lines: invoice.lines.map((line) => [line.description, String(line.quantity), cash(line.unitCents), cash(line.quantity * line.unitCents)]),
    totals: [
      [`Total (${invoice.currency})`, cash(invoice.totalCents)],
      ...(invoice.state === 'draft' ? [] : [['Paid', cash(paid)]]),
      ...(!voided && invoice.providerCreditCents > 0 ? [['Credit applied', cash(invoice.providerCreditCents)]] : []),
      ...(invoice.providerRefundedCents > 0 ? [['Refunded', cash(invoice.providerRefundedCents)]] : []),
      ...(overpaid > 0 ? [['Overpayment', cash(overpaid)]] : []),
    ],
    due: [voided ? 'Void' : 'Amount due', cash(voided ? 0 : (invoice.balanceCents ?? invoice.totalCents))],
    notes: invoice.notes || '',
    payLink: invoice.allowOnline && invoice.online?.hostedInvoiceUrl && !voided && invoice.balanceCents > 0 ? invoice.online.hostedInvoiceUrl : '',
  };
}

const clean = (value) => String(value || '').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();
export const invoiceFileName = (invoice, extension) => `${clean(invoice.number) || 'Draft invoice'} - ${clean(invoice.recipientName) || 'invoice'}.${extension}`;

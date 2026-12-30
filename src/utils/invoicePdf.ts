import { jsPDF } from 'jspdf';
import type { RepairJob, ShopSettings } from '../types';
import { formatDisplayDate } from './shopLogic';

function fmtPdfAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Rs. ${new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe)}`;
}

export function downloadRepairInvoicePdf(repair: RepairJob, settings: Partial<ShopSettings>): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;

  const shopName = settings.shopName || 'Hira Mobile And Gift Corners';
  const tagline = settings.tagline || 'Hira Repairing Shop · Mobile Service & Spare Parts';

  // Top cobalt header band
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, pageWidth, 88, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(shopName, margin, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(tagline, margin, 56);
  if (settings.contactNumber) {
    doc.text(`Phone: ${settings.contactNumber}`, margin, 72);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('REPAIR INVOICE', pageWidth - margin, 38, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(repair.jobCardNumber, pageWidth - margin, 56, { align: 'right' });
  doc.text(`Date: ${formatDisplayDate(repair.repairDate)}`, pageWidth - margin, 72, { align: 'right' });

  let y = 116;

  // Address / GST strip
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9.5);
  const metaParts: string[] = [];
  if (settings.address) metaParts.push(settings.address);
  if (settings.email) metaParts.push(settings.email);
  if (settings.gstNumber) metaParts.push(`GST: ${settings.gstNumber}`);
  if (metaParts.length > 0) {
    doc.text(metaParts.join('  |  '), margin, y);
    y += 18;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 22;

  // Two-column Customer & Device details
  const colW = contentWidth / 2 - 12;

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CUSTOMER DETAILS', margin, y);
  doc.text('DEVICE DETAILS', margin + colW + 24, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);

  doc.text(`Name: ${repair.customerName}`, margin, y);
  doc.text(`Brand & Model: ${repair.brand} ${repair.model}`, margin + colW + 24, y);
  y += 15;

  doc.text(`Mobile: ${repair.customerMobile}`, margin, y);
  doc.text(`Color: ${repair.color || 'N/A'}`, margin + colW + 24, y);
  y += 15;

  doc.text(`Status: ${repair.status}`, margin, y);
  doc.text(`IMEI: ${repair.imei || 'Not provided'}`, margin + colW + 24, y);
  y += 15;

  if (repair.expectedDeliveryDate || repair.technicianName) {
    doc.text(
      `Expected Delivery: ${repair.expectedDeliveryDate ? formatDisplayDate(repair.expectedDeliveryDate) : 'TBD'}`,
      margin,
      y
    );
    doc.text(`Technician: ${repair.technicianName || 'Shop Technician'}`, margin + colW + 24, y);
    y += 15;
  }

  y += 16;

  // Problem description box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  const problemLines = doc.splitTextToSize(repair.problemDescription, contentWidth - 24);
  const boxH = Math.max(54, problemLines.length * 14 + 34);
  doc.roundedRect(margin, y, contentWidth, boxH, 4, 4, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text('REPORTED ISSUE & ACCESSORIES', margin + 12, y + 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(problemLines, margin + 12, y + 34);

  y += boxH + 14;
  if (repair.accessoriesReceived) {
    doc.setFontSize(9.5);
    doc.text(`Accessories Received: ${repair.accessoriesReceived}`, margin, y);
    y += 16;
  }
  if (repair.partsUsed) {
    doc.setFontSize(9.5);
    doc.text(`Parts Replaced: ${repair.partsUsed}`, margin, y);
    y += 16;
  }

  y += 10;

  // Billing Summary Table
  doc.setFillColor(15, 23, 42);
  doc.rect(margin, y, contentWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DESCRIPTION', margin + 12, y + 17);
  doc.text('AMOUNT', pageWidth - margin - 12, y + 17, { align: 'right' });
  y += 26;

  const rows: Array<[string, string, boolean?]> = [
    [`Mobile Repair Service (${repair.brand} ${repair.model})`, fmtPdfAmount(repair.repairCost)],
    ['Advance Payment', fmtPdfAmount(repair.advancePayment)],
    ['Total Paid to Date', fmtPdfAmount(repair.paidAmount)],
    ['Remaining Balance Due', fmtPdfAmount(repair.remainingBalance), true],
  ];

  rows.forEach(([label, val, highlight], idx) => {
    if (highlight) {
      doc.setFillColor(239, 246, 255);
      doc.rect(margin, y, contentWidth, 30, 'F');
    } else if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, 26, 'F');
    }
    doc.setDrawColor(226, 232, 240);
    const h = highlight ? 30 : 26;
    doc.line(margin, y + h, pageWidth - margin, y + h);

    doc.setFont('helvetica', highlight ? 'bold' : 'normal');
    doc.setFontSize(highlight ? 11 : 10);
    doc.setTextColor(highlight ? 29 : 51, highlight ? 78 : 65, highlight ? 216 : 85);
    doc.text(label, margin + 12, y + (highlight ? 19 : 17));
    doc.text(val, pageWidth - margin - 12, y + (highlight ? 19 : 17), { align: 'right' });
    y += h;
  });

  y += 28;

  // Warranty & Terms
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  const warrantyDays = settings.warrantyDays ?? 30;
  doc.text(`Terms & Warranty (${warrantyDays} Days Service Warranty)`, margin, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const terms =
    repair.warrantyNote ||
    settings.invoiceTerms ||
    'Warranty covers replaced parts only. No warranty for physical or liquid damage.';
  const termLines = doc.splitTextToSize(terms, contentWidth);
  doc.text(termLines, margin, y);
  y += termLines.length * 13 + 36;

  // Signatures
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, y, margin + 160, y);
  doc.line(pageWidth - margin - 160, y, pageWidth - margin, y);
  y += 14;
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Customer Signature', margin, y);
  doc.text(`Authorized Signatory (${shopName})`, pageWidth - margin, y, { align: 'right' });

  // Footer
  const footerText = settings.invoiceFooter || `Thank you for choosing ${shopName}!`;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(footerText, pageWidth / 2, doc.internal.pageSize.getHeight() - 30, { align: 'center' });

  doc.save(`${repair.jobCardNumber}-Invoice.pdf`);
}

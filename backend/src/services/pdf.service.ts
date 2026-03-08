import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { Response } from 'express';
import path from 'path';
import fs from 'fs';

interface InvoicePDFData {
  invoice: {
    id: string;
    number: string;
    issueDate: Date;
    dueDate?: Date | null;
    subtotal: number;
    taxAmount: number;
    discount: number;
    total: number;
    paidAmount: number;
    notes?: string | null;
    terms?: string | null;
    status: string;
  };
  company: {
    name: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    postalCode?: string | null;
    taxId?: string | null;
    logo?: string | null;
    legalMention?: string | null;
    bankName?: string | null;
    bankIban?: string | null;
    bankBic?: string | null;
    currency: string;
  };
  client: {
    name: string;
    contactName?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    postalCode?: string | null;
    taxId?: string | null;
  };
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    discount: number;
    total: number;
  }>;
}

export async function generateInvoicePDF(data: InvoicePDFData, res: Response): Promise<void> {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=facture-${data.invoice.number}.pdf`);
  doc.pipe(res);

  const { invoice, company, client, items } = data;
  const currency = company.currency || 'EUR';

  // ─── Header ──────────────────────────────────
  // Company logo
  let logoEndY = 50;
  if (company.logo) {
    const logoPath = path.join(__dirname, '..', '..', 'uploads', company.logo);
    if (fs.existsSync(logoPath)) {
      try {
        doc.image(logoPath, 50, 50, { width: 80, height: 80, fit: [80, 80] });
        logoEndY = 140;
        // Company name beside logo
        doc.fontSize(20).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 140, 60);
        doc.fontSize(9).font('Helvetica').fillColor('#666');
        let yPos = 85;
        if (company.address) { doc.text(company.address, 140, yPos); yPos += 14; }
        if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 140, yPos); yPos += 14; }
        if (company.phone) { doc.text(`Tél: ${company.phone}`, 140, yPos); yPos += 14; }
        if (company.email) { doc.text(`Email: ${company.email}`, 140, yPos); yPos += 14; }
        if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 140, yPos); yPos += 14; }
      } catch (e) {
        // Logo rendering failed, fallback to text-only
        doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
        doc.fontSize(9).font('Helvetica').fillColor('#666');
        let yPos = 80;
        if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
        if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
        if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
        if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
        if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
      }
    } else {
      doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
      doc.fontSize(9).font('Helvetica').fillColor('#666');
      let yPos = 80;
      if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
      if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
      if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
      if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
      if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
    }
  } else {
    doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
    doc.fontSize(9).font('Helvetica').fillColor('#666');
    let yPos = 80;
    if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
    if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
    if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
    if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
    if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
  }

  // ─── Invoice Title ───────────────────────────
  const statusColors: Record<string, string> = {
    DRAFT: '#9ca3af',
    SENT: '#3b82f6',
    PAID: '#10b981',
    CANCELLED: '#ef4444',
    OVERDUE: '#f59e0b',
  };

  doc.fontSize(28).font('Helvetica-Bold').fillColor('#1a1a2e')
    .text('FACTURE', 350, 50, { align: 'right' });

  doc.fontSize(11).font('Helvetica').fillColor(statusColors[invoice.status] || '#666')
    .text(invoice.status, 350, 82, { align: 'right' });

  doc.fontSize(10).fillColor('#333');
  doc.text(`N°: ${invoice.number}`, 350, 100, { align: 'right' });
  doc.text(`Date: ${new Date(invoice.issueDate).toLocaleDateString('fr-FR')}`, 350, 116, { align: 'right' });
  if (invoice.dueDate) {
    doc.text(`Échéance: ${new Date(invoice.dueDate).toLocaleDateString('fr-FR')}`, 350, 132, { align: 'right' });
  }

  // ─── Client Box ──────────────────────────────
  const clientY = 170;
  doc.roundedRect(350, clientY, 200, 90, 5).fill('#f8f9fa');
  doc.fillColor('#1a1a2e').fontSize(10).font('Helvetica-Bold').text('FACTURER À', 360, clientY + 10);
  doc.font('Helvetica').fontSize(9).fillColor('#333');
  let cY = clientY + 28;
  doc.text(client.name, 360, cY); cY += 13;
  if (client.contactName) { doc.text(client.contactName, 360, cY); cY += 13; }
  if (client.address) { doc.text(client.address, 360, cY); cY += 13; }
  if (client.city) { doc.text(`${client.postalCode || ''} ${client.city}`, 360, cY); cY += 13; }
  if (client.email) { doc.text(client.email, 360, cY); }

  // ─── Items Table ─────────────────────────────
  const tableTop = 290;
  const colWidths = { desc: 200, qty: 50, price: 80, tax: 50, disc: 50, total: 80 };

  // Table Header
  doc.roundedRect(50, tableTop, 510, 25, 3).fill('#1a1a2e');
  doc.fillColor('#fff').fontSize(9).font('Helvetica-Bold');
  doc.text('Description', 58, tableTop + 7, { width: colWidths.desc });
  doc.text('Qté', 260, tableTop + 7, { width: colWidths.qty, align: 'center' });
  doc.text('Prix Unit.', 310, tableTop + 7, { width: colWidths.price, align: 'right' });
  doc.text('TVA %', 395, tableTop + 7, { width: colWidths.tax, align: 'center' });
  doc.text('Rem. %', 440, tableTop + 7, { width: colWidths.disc, align: 'center' });
  doc.text('Total', 490, tableTop + 7, { width: colWidths.total, align: 'right' });

  // Table Rows
  let rowY = tableTop + 30;
  doc.font('Helvetica').fontSize(9).fillColor('#333');

  items.forEach((item, index) => {
    const bgColor = index % 2 === 0 ? '#ffffff' : '#f8f9fa';
    doc.rect(50, rowY - 3, 510, 20).fill(bgColor);
    doc.fillColor('#333');
    doc.text(item.description, 58, rowY, { width: colWidths.desc });
    doc.text(String(item.quantity), 260, rowY, { width: colWidths.qty, align: 'center' });
    doc.text(`${item.unitPrice.toFixed(2)} ${currency}`, 310, rowY, { width: colWidths.price, align: 'right' });
    doc.text(`${item.taxRate}%`, 395, rowY, { width: colWidths.tax, align: 'center' });
    doc.text(`${item.discount}%`, 440, rowY, { width: colWidths.disc, align: 'center' });
    doc.text(`${item.total.toFixed(2)} ${currency}`, 490, rowY, { width: colWidths.total, align: 'right' });
    rowY += 22;
  });

  // ─── Totals ──────────────────────────────────
  const totalsY = rowY + 20;
  doc.rect(370, totalsY, 190, 90).fill('#f8f9fa');

  doc.fillColor('#555').fontSize(10).font('Helvetica');
  doc.text('Sous-total HT:', 380, totalsY + 8);
  doc.text(`${invoice.subtotal.toFixed(2)} ${currency}`, 380, totalsY + 8, { width: 170, align: 'right' });

  doc.text('TVA:', 380, totalsY + 26);
  doc.text(`${invoice.taxAmount.toFixed(2)} ${currency}`, 380, totalsY + 26, { width: 170, align: 'right' });

  if (invoice.discount > 0) {
    doc.text('Remise:', 380, totalsY + 44);
    doc.text(`-${invoice.discount.toFixed(2)} ${currency}`, 380, totalsY + 44, { width: 170, align: 'right' });
  }

  doc.rect(370, totalsY + 60, 190, 28).fill('#1a1a2e');
  doc.fillColor('#fff').fontSize(12).font('Helvetica-Bold');
  doc.text('TOTAL TTC:', 380, totalsY + 67);
  doc.text(`${invoice.total.toFixed(2)} ${currency}`, 380, totalsY + 67, { width: 170, align: 'right' });

  // ─── Payment Info & QR Code ──────────────────
  const bottomY = totalsY + 110;

  // QR Code
  try {
    const qrData = JSON.stringify({
      invoice: invoice.number,
      amount: invoice.total,
      company: company.name,
      date: invoice.issueDate,
    });
    const qrImage = await QRCode.toDataURL(qrData, { width: 100 });
    const qrBuffer = Buffer.from(qrImage.split(',')[1], 'base64');
    doc.image(qrBuffer, 50, bottomY, { width: 80 });
  } catch (e) {
    // QR generation failed, skip
  }

  // Bank details
  if (company.bankName) {
    doc.fillColor('#333').fontSize(9).font('Helvetica-Bold');
    doc.text('Coordonnées bancaires:', 150, bottomY);
    doc.font('Helvetica').fontSize(8).fillColor('#555');
    doc.text(`Banque: ${company.bankName}`, 150, bottomY + 15);
    if (company.bankIban) doc.text(`IBAN: ${company.bankIban}`, 150, bottomY + 28);
    if (company.bankBic) doc.text(`BIC: ${company.bankBic}`, 150, bottomY + 41);
  }

  // Notes
  if (invoice.notes) {
    doc.fillColor('#555').fontSize(8).font('Helvetica');
    doc.text(`Notes: ${invoice.notes}`, 50, bottomY + 90, { width: 510 });
  }

  // ─── Footer ──────────────────────────────────
  const footerY = 760;
  doc.moveTo(50, footerY).lineTo(560, footerY).strokeColor('#ddd').stroke();

  if (company.legalMention) {
    doc.fillColor('#999').fontSize(7).font('Helvetica');
    doc.text(company.legalMention, 50, footerY + 8, { width: 510, align: 'center' });
  }

  doc.fillColor('#bbb').fontSize(7);
  doc.text(`Facture générée par SmartInvoice Pro - ${new Date().toLocaleDateString('fr-FR')}`, 50, footerY + 22, { width: 510, align: 'center' });

  doc.end();
}

// ─── Quote PDF ─────────────────────────────────

interface QuotePDFData {
  quote: {
    id: string;
    number: string;
    issueDate: Date;
    validUntil?: Date | null;
    subtotal: number;
    taxAmount: number;
    discount: number;
    total: number;
    notes?: string | null;
    terms?: string | null;
    status: string;
  };
  company: {
    name: string;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    postalCode?: string | null;
    taxId?: string | null;
    logo?: string | null;
    legalMention?: string | null;
    bankName?: string | null;
    bankIban?: string | null;
    bankBic?: string | null;
    currency: string;
  };
  client: {
    name: string;
    contactName?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    country?: string | null;
    postalCode?: string | null;
    taxId?: string | null;
  };
  items: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxRate: number;
    discount: number;
    total: number;
  }>;
}

export async function generateQuotePDF(data: QuotePDFData, res: Response): Promise<void> {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=devis-${data.quote.number}.pdf`);
  doc.pipe(res);

  const { quote, company, client, items } = data;
  const currency = company.currency || 'EUR';

  // ─── Header ──────────────────────────────────
  let logoEndY = 50;
  if (company.logo) {
    const logoPath = path.join(__dirname, '..', '..', 'uploads', company.logo);
    if (fs.existsSync(logoPath)) {
      try {
        doc.image(logoPath, 50, 50, { width: 80, height: 80, fit: [80, 80] });
        logoEndY = 140;
        doc.fontSize(20).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 140, 60);
        doc.fontSize(9).font('Helvetica').fillColor('#666');
        let yPos = 85;
        if (company.address) { doc.text(company.address, 140, yPos); yPos += 14; }
        if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 140, yPos); yPos += 14; }
        if (company.phone) { doc.text(`Tél: ${company.phone}`, 140, yPos); yPos += 14; }
        if (company.email) { doc.text(`Email: ${company.email}`, 140, yPos); yPos += 14; }
        if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 140, yPos); yPos += 14; }
      } catch (e) {
        doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
        doc.fontSize(9).font('Helvetica').fillColor('#666');
        let yPos = 80;
        if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
        if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
        if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
        if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
        if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
      }
    } else {
      doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
      doc.fontSize(9).font('Helvetica').fillColor('#666');
      let yPos = 80;
      if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
      if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
      if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
      if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
      if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
    }
  } else {
    doc.fontSize(24).font('Helvetica-Bold').fillColor('#1a1a2e').text(company.name, 50, 50);
    doc.fontSize(9).font('Helvetica').fillColor('#666');
    let yPos = 80;
    if (company.address) { doc.text(company.address, 50, yPos); yPos += 14; }
    if (company.city) { doc.text(`${company.postalCode || ''} ${company.city}`, 50, yPos); yPos += 14; }
    if (company.phone) { doc.text(`Tél: ${company.phone}`, 50, yPos); yPos += 14; }
    if (company.email) { doc.text(`Email: ${company.email}`, 50, yPos); yPos += 14; }
    if (company.taxId) { doc.text(`N° TVA: ${company.taxId}`, 50, yPos); yPos += 14; }
  }

  // ─── Quote Title ─────────────────────────────
  const statusColors: Record<string, string> = {
    DRAFT: '#9ca3af',
    SENT: '#3b82f6',
    ACCEPTED: '#10b981',
    REJECTED: '#ef4444',
  };

  doc.fontSize(28).font('Helvetica-Bold').fillColor('#1a1a2e')
    .text('DEVIS', 350, 50, { align: 'right' });

  doc.fontSize(11).font('Helvetica').fillColor(statusColors[quote.status] || '#666')
    .text(quote.status, 350, 82, { align: 'right' });

  doc.fontSize(10).fillColor('#333');
  doc.text(`N°: ${quote.number}`, 350, 100, { align: 'right' });
  doc.text(`Date: ${new Date(quote.issueDate).toLocaleDateString('fr-FR')}`, 350, 116, { align: 'right' });
  if (quote.validUntil) {
    doc.text(`Valide jusqu'au: ${new Date(quote.validUntil).toLocaleDateString('fr-FR')}`, 350, 132, { align: 'right' });
  }

  // ─── Client Box ──────────────────────────────
  const clientY = 170;
  doc.roundedRect(350, clientY, 200, 90, 5).fill('#f8f9fa');
  doc.fillColor('#1a1a2e').fontSize(10).font('Helvetica-Bold').text('CLIENT', 360, clientY + 10);
  doc.font('Helvetica').fontSize(9).fillColor('#333');
  let cY = clientY + 28;
  doc.text(client.name, 360, cY); cY += 13;
  if (client.contactName) { doc.text(client.contactName, 360, cY); cY += 13; }
  if (client.address) { doc.text(client.address, 360, cY); cY += 13; }
  if (client.city) { doc.text(`${client.postalCode || ''} ${client.city}`, 360, cY); cY += 13; }
  if (client.email) { doc.text(client.email, 360, cY); }

  // ─── Items Table ─────────────────────────────
  const tableTop = 290;
  const colWidths = { desc: 200, qty: 50, price: 80, tax: 50, disc: 50, total: 80 };

  doc.roundedRect(50, tableTop, 510, 25, 3).fill('#1a1a2e');
  doc.fillColor('#fff').fontSize(9).font('Helvetica-Bold');
  doc.text('Description', 58, tableTop + 7, { width: colWidths.desc });
  doc.text('Qté', 260, tableTop + 7, { width: colWidths.qty, align: 'center' });
  doc.text('Prix Unit.', 310, tableTop + 7, { width: colWidths.price, align: 'right' });
  doc.text('TVA %', 395, tableTop + 7, { width: colWidths.tax, align: 'center' });
  doc.text('Rem. %', 440, tableTop + 7, { width: colWidths.disc, align: 'center' });
  doc.text('Total', 490, tableTop + 7, { width: colWidths.total, align: 'right' });

  let rowY = tableTop + 30;
  doc.font('Helvetica').fontSize(9).fillColor('#333');

  items.forEach((item, index) => {
    const bgColor = index % 2 === 0 ? '#ffffff' : '#f8f9fa';
    doc.rect(50, rowY - 3, 510, 20).fill(bgColor);
    doc.fillColor('#333');
    doc.text(item.description, 58, rowY, { width: colWidths.desc });
    doc.text(String(item.quantity), 260, rowY, { width: colWidths.qty, align: 'center' });
    doc.text(`${item.unitPrice.toFixed(2)} ${currency}`, 310, rowY, { width: colWidths.price, align: 'right' });
    doc.text(`${item.taxRate}%`, 395, rowY, { width: colWidths.tax, align: 'center' });
    doc.text(`${item.discount}%`, 440, rowY, { width: colWidths.disc, align: 'center' });
    doc.text(`${item.total.toFixed(2)} ${currency}`, 490, rowY, { width: colWidths.total, align: 'right' });
    rowY += 22;
  });

  // ─── Totals ──────────────────────────────────
  const totalsY = rowY + 20;
  doc.rect(370, totalsY, 190, 90).fill('#f8f9fa');

  doc.fillColor('#555').fontSize(10).font('Helvetica');
  doc.text('Sous-total HT:', 380, totalsY + 8);
  doc.text(`${quote.subtotal.toFixed(2)} ${currency}`, 380, totalsY + 8, { width: 170, align: 'right' });

  doc.text('TVA:', 380, totalsY + 26);
  doc.text(`${quote.taxAmount.toFixed(2)} ${currency}`, 380, totalsY + 26, { width: 170, align: 'right' });

  if (quote.discount > 0) {
    doc.text('Remise:', 380, totalsY + 44);
    doc.text(`-${quote.discount.toFixed(2)} ${currency}`, 380, totalsY + 44, { width: 170, align: 'right' });
  }

  doc.rect(370, totalsY + 60, 190, 28).fill('#1a1a2e');
  doc.fillColor('#fff').fontSize(12).font('Helvetica-Bold');
  doc.text('TOTAL TTC:', 380, totalsY + 67);
  doc.text(`${quote.total.toFixed(2)} ${currency}`, 380, totalsY + 67, { width: 170, align: 'right' });

  // ─── Notes ───────────────────────────────────
  const bottomY = totalsY + 110;
  if (quote.notes) {
    doc.fillColor('#555').fontSize(8).font('Helvetica');
    doc.text(`Notes: ${quote.notes}`, 50, bottomY, { width: 510 });
  }

  // ─── Footer ──────────────────────────────────
  const footerY2 = 760;
  doc.moveTo(50, footerY2).lineTo(560, footerY2).strokeColor('#ddd').stroke();

  if (company.legalMention) {
    doc.fillColor('#999').fontSize(7).font('Helvetica');
    doc.text(company.legalMention, 50, footerY2 + 8, { width: 510, align: 'center' });
  }

  doc.fillColor('#bbb').fontSize(7);
  doc.text(`Devis généré par SmartInvoice Pro - ${new Date().toLocaleDateString('fr-FR')}`, 50, footerY2 + 22, { width: 510, align: 'center' });

  doc.end();
}

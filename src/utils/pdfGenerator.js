import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNativeCapacitor } from './api';
import logoImgUrl from '../assets/logo.jpg';

export const HINDI_SLOGAN =
  '🙏 Shiva Dairy – Asalatganj की ओर से धन्यवाद! आपका आज का दूध बिल प्रस्तुत है। शुद्धता और बेहतर सेवा हमारा संकल्प है। आपका विश्वास हमारी पहचान है। 🥛';

function formatDateReadable(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

let cachedLogoDataUrl = null;
async function getLogoDataUrl() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = logoImgUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.arc(120, 120, 118, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0, 240, 240);
    cachedLogoDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

function renderSloganImage() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1400;
    canvas.height = 110;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0f766e';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px "Segoe UI", "Noto Sans Devanagari", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '🙏 Shiva Dairy – Asalatganj की ओर से धन्यवाद! आपका आज का दूध बिल प्रस्तुत है।',
      canvas.width / 2,
      36
    );
    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 26px "Segoe UI", "Noto Sans Devanagari", sans-serif';
    ctx.fillText(
      'शुद्धता और बेहतर सेवा हमारा संकल्प है। आपका विश्वास हमारी पहचान है। 🥛',
      canvas.width / 2,
      78
    );
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Real PDF Download: saves directly to Documents/ShivaDairy on Android APK, or downloads in browser.
 */
export async function downloadPdfOnly(doc, fileName) {
  if (isNativeCapacitor()) {
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.split(',')[1];
    try {
      await Filesystem.writeFile({
        path: `ShivaDairy/${fileName}`,
        data: base64,
        directory: Directory.Documents,
        recursive: true,
      });
      return { ok: true, savedTo: `Documents/ShivaDairy/${fileName}` };
    } catch {
      await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Data,
        recursive: true,
      });
      return { ok: true, savedTo: fileName };
    }
  }
  doc.save(fileName);
  return { ok: true, savedTo: fileName };
}

/**
 * Shares the actual PDF file via WhatsApp / Android Share Sheet (or browser Web Share).
 */
export async function sharePdfFile(doc, fileName, shareText) {
  if (isNativeCapacitor()) {
    const dataUri = doc.output('datauristring');
    const base64 = dataUri.split(',')[1];
    const cached = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: fileName,
      text: shareText,
      url: cached.uri,
      dialogTitle: 'Send PDF on WhatsApp',
    });
    return { ok: true };
  }

  const blob = doc.output('blob');
  const file = new File([blob], fileName, { type: 'application/pdf' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: fileName,
      text: shareText,
      files: [file],
    });
    return { ok: true };
  }
  doc.save(fileName);
  return { ok: true, fallbackDownloaded: true };
}

export async function buildTestSlipPDF({ slip, member, settings }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const logoUrl = await getLogoDataUrl();
  if (logoUrl) {
    doc.addImage(logoUrl, 'JPEG', margin, 10, 18, 18);
  }

  const textX = logoUrl ? margin + 21 : margin;
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(settings.dairyName || 'Shiva Dairy Asalatganj', textX, 17);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(settings.address || 'Asalatganj, Rasulabad, Kanpur Dehat', textX, 23);
  doc.text(`Contact: ${settings.ownerPhone || '9120523867'}`, textX, 28);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MILK TEST SLIP', pageWidth - margin, 17, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Date: ${formatDateReadable(slip.date)}`, pageWidth - margin, 23, { align: 'right' });
  doc.text(`${slip.shift} | ${slip.time}`, pageWidth - margin, 28, { align: 'right' });

  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.6);
  doc.line(margin, 33, pageWidth - margin, 33);

  // Member Box
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, 39, pageWidth - margin * 2, 20, 2, 2, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Member: ${member.name}`, margin + 5, 47);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Mobile: ${member.phone}`, margin + 5, 54);

  doc.setFillColor(15, 118, 110);
  doc.roundedRect(pageWidth - margin - 42, 43, 37, 10, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`ID: ${member.id}`, pageWidth - margin - 23.5, 49.5, { align: 'center' });

  autoTable(doc, {
    startY: 66,
    margin: { left: margin, right: margin },
    head: [['Machine Parameter', 'Value']],
    body: [
      ['Date & Time', `${formatDateReadable(slip.date)} (${slip.time})`],
      ['Shift', slip.shift],
      ['FAT (%)', `${Number(slip.fat).toFixed(1)} %`],
      ['SNF (%)', `${Number(slip.snf).toFixed(1)} %`],
      ['Machine Rate (per L)', `Rs. ${Number(slip.rate).toFixed(2)} / L`],
      ['Milk Quantity', `${Number(slip.quantity).toFixed(2)} Litres`],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold', fontSize: 10 },
    bodyStyles: { fontSize: 10, textColor: [15, 23, 42], cellPadding: 4 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  const finalY = doc.lastAutoTable.finalY + 8;
  doc.setDrawColor(15, 118, 110);
  doc.setFillColor(240, 253, 250);
  doc.roundedRect(margin, finalY, pageWidth - margin * 2, 20, 2, 2, 'FD');

  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('FINAL AMOUNT:', margin + 6, finalY + 12.5);
  doc.setFontSize(14);
  doc.text(`Rs. ${Number(slip.totalAmount).toFixed(2)}`, pageWidth - margin - 6, finalY + 13, { align: 'right' });

  const sloganImg = renderSloganImage();
  if (sloganImg) {
    doc.addImage(sloganImg, 'PNG', margin, pageHeight - 28, pageWidth - margin * 2, 14.5);
  }

  const fileName = `Slip_${member.id}_${slip.date}_${slip.shift}.pdf`;
  return { doc, fileName };
}

export async function buildCycleInvoicePDF({
  invoice,
  member,
  slips,
  settings,
  copyLabel = 'CUSTOMER COPY',
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const logoUrl = await getLogoDataUrl();
  if (logoUrl) {
    doc.addImage(logoUrl, 'JPEG', margin, 10, 17, 17);
  }

  const textX = logoUrl ? margin + 20 : margin;
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(settings.dairyName || 'Shiva Dairy Asalatganj', textX, 16);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(settings.address || 'Asalatganj, Rasulabad, Kanpur Dehat', textX, 21.5);
  doc.text(`Contact: ${settings.ownerPhone || '9120523867'}`, textX, 26.5);

  doc.setDrawColor(15, 118, 110);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageWidth - margin - 46, 10, 46, 7.5, 1.5, 1.5, 'FD');
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(copyLabel, pageWidth - margin - 23, 15, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Invoice: ${invoice.invoiceNo}`, pageWidth - margin, 22.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Cycle: ${formatDateReadable(invoice.fromDate)} to ${formatDateReadable(invoice.toDate)}`,
    pageWidth - margin,
    27.5,
    { align: 'right' }
  );

  doc.setDrawColor(15, 118, 110);
  doc.setLineWidth(0.5);
  doc.line(margin, 32, pageWidth - margin, 32);

  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, 36, pageWidth - margin * 2, 15, 2, 2, 'D');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Member: ${member.name} (ID: ${member.id})`, margin + 4, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Mobile: ${member.phone}`, margin + 4, 48);
  doc.text(
    `Samples: ${slips.length}   |   Total Milk: ${Number(invoice.totalLitres).toFixed(2)} L`,
    pageWidth - margin - 4,
    48,
    { align: 'right' }
  );

  const tableRows = slips.map((s) => [
    formatDateReadable(s.date),
    s.shift,
    `${Number(s.quantity).toFixed(2)} L`,
    `${Number(s.fat).toFixed(1)}%`,
    `${Number(s.snf).toFixed(1)}%`,
    `Rs. ${Number(s.rate).toFixed(2)}`,
    `Rs. ${Number(s.totalAmount).toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: 55,
    margin: { left: margin, right: margin },
    head: [['Date', 'Shift', 'Qty', 'FAT', 'SNF', 'Rate/L', 'Amount']],
    body: tableRows.length ? tableRows : [['-', '-', '0.00 L', '-', '-', 'Rs. 0.00', 'Rs. 0.00']],
    theme: 'grid',
    styles: { fillColor: [255, 255, 255], textColor: [15, 23, 42], lineColor: [203, 213, 225] },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8.5 },
    bodyStyles: { fontSize: 8.2, cellPadding: 2 },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const y = Math.min(doc.lastAutoTable.finalY + 6, pageHeight - 78);

  const boxX = pageWidth - margin - 88;
  const boxW = 88;
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(boxX, y, boxW, 43, 2, 2, 'D');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('10-Day Milk Total:', boxX + 4, y + 6.5);
  doc.text(`Rs. ${Number(invoice.milkAmount).toFixed(2)}`, boxX + boxW - 4, y + 6.5, { align: 'right' });

  doc.text('Previous Pending (+):', boxX + 4, y + 13);
  doc.text(`Rs. ${Number(invoice.pendingAmount).toFixed(2)}`, boxX + boxW - 4, y + 13, { align: 'right' });

  doc.text('Advance Deducted (-):', boxX + 4, y + 19.5);
  doc.text(`- Rs. ${Number(invoice.advanceAmount).toFixed(2)}`, boxX + boxW - 4, y + 19.5, { align: 'right' });

  const otherLbl = invoice.otherNote ? `Other (${invoice.otherNote}):` : 'Other (+/-):';
  doc.text(otherLbl.slice(0, 24), boxX + 4, y + 26);
  doc.text(`Rs. ${Number(invoice.otherAdjustment).toFixed(2)}`, boxX + boxW - 4, y + 26, { align: 'right' });

  doc.setDrawColor(15, 118, 110);
  doc.line(boxX + 4, y + 29.5, boxX + boxW - 4, y + 29.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 118, 110);
  doc.text('NET PAYABLE:', boxX + 4, y + 36);
  doc.text(`Rs. ${Number(invoice.netPayable).toFixed(2)}`, boxX + boxW - 4, y + 36, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Paid Now: Rs. ${Number(invoice.paidNow).toFixed(2)}`, boxX + 4, y + 41);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Notes:', margin, y + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(invoice.notes || '10-Day Milk Payout Settlement', margin, y + 12.5, { maxWidth: 82 });

  const sloganImg = renderSloganImage();
  if (sloganImg) {
    doc.addImage(sloganImg, 'PNG', margin, pageHeight - 26, pageWidth - margin * 2, 14);
  }

  const safeCopy = copyLabel.replace(/[^A-Z]/g, '_');
  const fileName = `Invoice_${invoice.invoiceNo}_${member.id}_${safeCopy}.pdf`;
  return { doc, fileName };
}

export async function buildMemberStatementPDF({ member, slips, settings, periodLabel }) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;

  const logoUrl = await getLogoDataUrl();
  if (logoUrl) {
    doc.addImage(logoUrl, 'JPEG', margin, 10, 16, 16);
  }
  const textX = logoUrl ? margin + 19 : margin;
  doc.setTextColor(15, 118, 110);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(settings.dairyName || 'Shiva Dairy Asalatganj', textX, 16);
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${settings.address} | Contact: ${settings.ownerPhone}`, textX, 22);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`Member: ${member.name} (ID: ${member.id}) | Mobile: ${member.phone}`, margin, 34);

  const rows = slips.map((s) => [
    `${formatDateReadable(s.date)} (${s.shift})`,
    `${Number(s.quantity).toFixed(2)} L`,
    `${Number(s.fat).toFixed(1)}%`,
    `${Number(s.snf).toFixed(1)}%`,
    `Rs. ${Number(s.rate).toFixed(2)}`,
    `Rs. ${Number(s.totalAmount).toFixed(2)}`,
  ]);

  autoTable(doc, {
    startY: 40,
    margin: { left: margin, right: margin },
    head: [['Date & Shift', 'Qty', 'FAT', 'SNF', 'Rate/L', 'Total']],
    body: rows.length ? rows : [['-', '-', '-', '-', '-', 'Rs. 0.00']],
    theme: 'grid',
    headStyles: { fillColor: [15, 118, 110], fontSize: 9 },
    bodyStyles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const sloganImg = renderSloganImage();
  if (sloganImg) {
    doc.addImage(sloganImg, 'PNG', margin, pageHeight - 26, pageWidth - margin * 2, 14);
  }

  const fileName = `Statement_${member.id}_${periodLabel.replace(/\s+/g, '_')}.pdf`;
  return { doc, fileName };
}

export function formatSlipText({ slip, member, settings }) {
  return (
    `*${settings.dairyName || 'Shiva Dairy Asalatganj'}*\n` +
    `Milk Test Slip (ID: ${member.id})\n` +
    `Date: ${formatDateReadable(slip.date)} | ${slip.time} (${slip.shift})\n` +
    `Qty: ${Number(slip.quantity).toFixed(2)} L\n` +
    `FAT: ${Number(slip.fat).toFixed(1)}% | SNF: ${Number(slip.snf).toFixed(1)}%\n` +
    `Rate: Rs.${Number(slip.rate).toFixed(2)}/L\n` +
    `*Total Amount: Rs.${Number(slip.totalAmount).toFixed(2)}*\n\n` +
    `${HINDI_SLOGAN}`
  );
}

export function formatInvoiceText({ invoice, member, settings }) {
  return (
    `*${settings.dairyName || 'Shiva Dairy Asalatganj'}*\n` +
    `10-Day Invoice: ${invoice.invoiceNo} (ID: ${member.id})\n` +
    `Cycle: ${formatDateReadable(invoice.fromDate)} - ${formatDateReadable(invoice.toDate)}\n` +
    `Milk: ${Number(invoice.totalLitres).toFixed(2)} L = Rs.${Number(invoice.milkAmount).toFixed(2)}\n` +
    `Pending(+): Rs.${Number(invoice.pendingAmount).toFixed(2)} | Advance(-): Rs.${Number(invoice.advanceAmount).toFixed(2)}\n` +
    `*Net Payable: Rs.${Number(invoice.netPayable).toFixed(2)}*\n\n` +
    `${HINDI_SLOGAN}`
  );
}

export function openSmsApp(phone, message) {
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const target = cleanPhone ? `+91${cleanPhone}` : '';
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const sep = isIOS ? '&' : '?';
  window.location.href = `sms:${target}${sep}body=${encodeURIComponent(message)}`;
}

export function openWhatsAppChat(phone, message) {
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const waUrl = cleanPhone
    ? `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

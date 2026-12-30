const PDFDocument = require('pdfkit');

function formatMoney(amount) {
  const value = Number(amount || 0);
  return `$${value.toFixed(2)}`;
}

function formatDate(date) {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(date) {
  if (!date) return '—';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatActor(user) {
  if (!user) return '—';
  const roleLabel = user.role === 'guest' ? 'Guest' : user.role === 'front_desk' ? 'Front desk' : 'Admin';
  return user.name ? `${user.name} (${roleLabel})` : roleLabel;
}

function buildBillPdf({ bill, stay, reservation, hotel, roomType, room, guest, checkedInBy, checkedOutBy }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width;
    const margin = 48;
    const contentWidth = pageWidth - margin * 2;
    const emerald = '#065f46';
    const emeraldLight = '#ecfdf5';
    const stoneDark = '#1c1917';
    const stoneMuted = '#57534e';
    const stoneBorder = '#e7e5e4';
    const stoneBg = '#fafaf9';

    // Brand header bar
    doc.rect(0, 0, pageWidth, 96).fill(emerald);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text('LG-1 HOTELS', margin, 30);
    doc.fillColor('#d1fae5').font('Helvetica').fontSize(9.5).text('TAX INVOICE / GUEST STAY BILL', margin, 56);

    const invoiceRef = `INV-${String(bill._id).slice(-8).toUpperCase()}`;
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(11).text(invoiceRef, margin, 32, { width: contentWidth, align: 'right' });
    doc.fillColor('#d1fae5').font('Helvetica').fontSize(9).text(`Issued: ${formatDateTime(bill.issuedAt || bill.createdAt)}`, margin, 50, { width: contentWidth, align: 'right' });

    const isPaid = bill.paymentStatus === 'paid';
    const badgeText = isPaid ? 'PAID' : 'PAYMENT PENDING';
    const badgeWidth = isPaid ? 58 : 112;
    const badgeX = pageWidth - margin - badgeWidth;
    doc.roundedRect(badgeX, 66, badgeWidth, 18, 4).fill(isPaid ? '#10b981' : '#f59e0b');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.5).text(badgeText, badgeX, 71.5, { width: badgeWidth, align: 'center' });

    let y = 122;

    // Guest & Hotel two-column block
    const colWidth = (contentWidth - 24) / 2;
    doc.fillColor(emerald).font('Helvetica-Bold').fontSize(8).text('BILLED TO', margin, y);
    doc.fillColor(emerald).font('Helvetica-Bold').fontSize(8).text('PROPERTY & ROOM', margin + colWidth + 24, y);
    y += 14;

    doc.fillColor(stoneDark).font('Helvetica-Bold').fontSize(11).text(guest?.name || 'Guest', margin, y);
    doc.fillColor(stoneDark).font('Helvetica-Bold').fontSize(11).text(hotel?.name || 'LG-1 Hotel', margin + colWidth + 24, y);
    y += 16;

    doc.fillColor(stoneMuted).font('Helvetica').fontSize(9);
    doc.text(guest?.email || '—', margin, y);
    doc.text(hotel?.address || hotel?.city || '—', margin + colWidth + 24, y, { width: colWidth });
    const rightY = doc.y;
    y += 14;
    doc.text(`Booking code: ${reservation?.bookingCode || '—'}`, margin, y);
    doc.text(hotel?.city || '', margin + colWidth + 24, Math.max(rightY, y));
    y += 14;
    doc.text(`Guests: ${reservation?.guestsCount || 1}`, margin, y);
    const roomLine = room?.roomNumber
      ? `Room ${room.roomNumber}${room.floor !== undefined ? ` (Floor ${room.floor})` : ''}`
      : 'Room —';
    doc.text(`${roomType?.name || 'Room type'} · ${roomLine}`, margin + colWidth + 24, y);

    y += 28;

    // Stay timeline box
    doc.roundedRect(margin, y, contentWidth, 72, 6).fillAndStroke(stoneBg, stoneBorder);
    const cellW = contentWidth / 3;

    doc.fillColor(stoneMuted).font('Helvetica-Bold').fontSize(7.5).text('BOOKED DATES', margin + 14, y + 12);
    doc.fillColor(stoneDark).font('Helvetica-Bold').fontSize(9).text(
      `${formatDate(reservation?.checkInDate)} – ${formatDate(reservation?.checkOutDate)}`,
      margin + 14,
      y + 25,
      { width: cellW - 18 }
    );

    doc.fillColor(stoneMuted).font('Helvetica-Bold').fontSize(7.5).text('ACTUAL CHECK-IN', margin + cellW + 10, y + 12);
    doc.fillColor(stoneDark).font('Helvetica-Bold').fontSize(9).text(formatDateTime(stay?.actualCheckIn), margin + cellW + 10, y + 25, { width: cellW - 14 });
    doc.fillColor(stoneMuted).font('Helvetica').fontSize(8).text(`By: ${formatActor(checkedInBy)}`, margin + cellW + 10, y + 48, { width: cellW - 14 });

    doc.fillColor(stoneMuted).font('Helvetica-Bold').fontSize(7.5).text('ACTUAL CHECK-OUT', margin + cellW * 2 + 6, y + 12);
    doc.fillColor(stoneDark).font('Helvetica-Bold').fontSize(9).text(formatDateTime(stay?.actualCheckOut), margin + cellW * 2 + 6, y + 25, { width: cellW - 18 });
    doc.fillColor(stoneMuted).font('Helvetica').fontSize(8).text(`By: ${formatActor(checkedOutBy)}`, margin + cellW * 2 + 6, y + 48, { width: cellW - 18 });

    y += 96;

    // Charges table header
    doc.fillColor(emerald).font('Helvetica-Bold').fontSize(8).text('CHARGE SUMMARY', margin, y);
    y += 14;

    doc.rect(margin, y, contentWidth, 26).fill(emeraldLight);
    doc.fillColor(emerald).font('Helvetica-Bold').fontSize(8.5);
    doc.text('DESCRIPTION', margin + 12, y + 9);
    doc.text('AMOUNT', margin, y + 9, { width: contentWidth - 12, align: 'right' });
    y += 26;

    const checkOutDate = stay?.actualCheckOut ? new Date(stay.actualCheckOut) : new Date(bill.issuedAt || Date.now());
    const checkInDate = stay?.actualCheckIn ? new Date(stay.actualCheckIn) : checkOutDate;
    const nights = Math.max(1, Math.ceil((checkOutDate - checkInDate) / 86400000));
    const nightlyRate = Number(roomType?.basePricePerNight || 0);
    const roomDesc = nightlyRate > 0 && Math.abs(nights * nightlyRate - Number(bill.roomCharges)) < 0.01
      ? `Room charges — ${roomType?.name || 'Stay'} (${nights} night${nights > 1 ? 's' : ''} × ${formatMoney(nightlyRate)})`
      : `Room charges — ${roomType?.name || 'Stay'}`;

    const drawRow = (label, amount, isSubtle = false) => {
      if (y > doc.page.height - 130) {
        doc.addPage();
        y = 56;
      }
      doc.fillColor(isSubtle ? stoneMuted : stoneDark).font(isSubtle ? 'Helvetica' : 'Helvetica-Bold').fontSize(9.5);
      doc.text(label, margin + 12, y + 9, { width: contentWidth - 120 });
      doc.text(formatMoney(amount), margin, y + 9, { width: contentWidth - 12, align: 'right' });
      y += 28;
      doc.moveTo(margin, y).lineTo(margin + contentWidth, y).lineWidth(0.6).strokeColor(stoneBorder).stroke();
    };

    drawRow(roomDesc, bill.roomCharges, false);

    const extraCharges = Array.isArray(bill.extraCharges) ? bill.extraCharges : [];
    for (const charge of extraCharges) {
      drawRow(charge.label || 'Extra charge', charge.amount, true);
    }

    const subtotal = Number(bill.roomCharges || 0) + extraCharges.reduce((sum, c) => sum + Number(c.amount || 0), 0);

    y += 10;
    const summaryLabelX = margin + contentWidth - 220;
    doc.fillColor(stoneMuted).font('Helvetica').fontSize(9.5);
    doc.text('Subtotal', summaryLabelX, y, { width: 105, align: 'right' });
    doc.fillColor(stoneDark).text(formatMoney(subtotal), margin, y, { width: contentWidth - 12, align: 'right' });
    y += 20;

    doc.fillColor(stoneMuted).font('Helvetica').fontSize(9.5);
    doc.text('Tax (12%)', summaryLabelX, y, { width: 105, align: 'right' });
    doc.fillColor(stoneDark).text(formatMoney(bill.tax), margin, y, { width: contentWidth - 12, align: 'right' });
    y += 22;

    doc.roundedRect(summaryLabelX - 10, y - 4, 230, 32, 6).fill(emerald);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(11);
    doc.text('Total Amount', summaryLabelX, y + 6, { width: 105, align: 'right' });
    doc.text(formatMoney(bill.totalAmount), margin, y + 6, { width: contentWidth - 12, align: 'right' });

    // Footer
    const footerY = doc.page.height - 72;
    doc.moveTo(margin, footerY).lineTo(margin + contentWidth, footerY).lineWidth(0.6).strokeColor(stoneBorder).stroke();
    doc.fillColor(stoneMuted).font('Helvetica').fontSize(8.5).text(
      'Thank you for staying with LG-1 Hotels. This is a computer-generated invoice and does not require a physical signature.',
      margin,
      footerY + 12,
      { width: contentWidth, align: 'center' }
    );

    doc.end();
  });
}

module.exports = { buildBillPdf };

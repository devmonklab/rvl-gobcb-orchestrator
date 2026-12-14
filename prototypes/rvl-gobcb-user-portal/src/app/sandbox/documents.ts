// SANDBOX-ONLY. The files the server would render: ticket PDF (on the admin prototype's artwork, with a
// scannable QR code and a DEMO stamp), a ZIP of an order's tickets, and the invoice PDF.
import qrcode from 'qrcode-generator';
import { jpegPdf, zipFiles } from './zip';

const money = (value: number) => `BDT ${Number(value).toFixed(2)}`;
const day = (value: string) => new Date(value).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
const time = (value: string) => new Date(value).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

function pen(width: number, height: number) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const g = canvas.getContext('2d')!;
  const write = (text: unknown, x: number, y: number, { size = 20, bold = false, color = '#00201f', max = undefined as number | undefined, align = 'left' as CanvasTextAlign } = {}) => {
    g.font = `${bold ? 700 : 400} ${size}px Roboto, "Noto Sans Bengali", sans-serif`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(String(text ?? ''), x, y, max);
  };
  return { canvas, g, write };
}

function pdfOf(canvas: HTMLCanvasElement): Uint8Array {
  const url = canvas.toDataURL('image/jpeg', 0.92);
  return jpegPdf(Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0)), canvas.width, canvas.height);
}

function drawQr(g: CanvasRenderingContext2D, text: string, x: number, y: number, side: number): void {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const cell = side / (count + 4);
  g.fillStyle = '#fff';
  g.fillRect(x, y, side, side);
  g.fillStyle = '#000';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) g.fillRect(x + (col + 2) * cell, y + (row + 2) * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
}

async function ticketPdf(booking: any, ticket: any): Promise<Uint8Array> {
  const art = new Image();
  art.src = 'assets/sandbox/ticket-single.jpg';
  await art.decode();
  const { canvas, g, write } = pen(art.width, art.height);
  g.drawImage(art, 0, 0);
  const event = booking.eventDetails;
  const segment = event.segments[0];
  const seat = booking.venueDetails;
  const details = [
    ['Ticket ID', ticket.ticketNumber],
    ['Gallery', seat.gallery],
    ['Block / Level', `${seat.block} / ${seat.level}`],
    ['Seat', ticket.seat || 'Free seating'],
    ['Price', money(booking.pricePerSeat)],
  ];
  write(ticket.ticketHolderName, 58, 198, { max: 230 });
  write(ticket.ticketHolderIdentification, 320, 198, { max: 230 });
  write(`${event.venue.name}, ${event.venue.location}`, 85, 666, { size: 17, max: 480 });
  details.forEach(([label, value], i) => {
    write(label, 53, 778 + i * 52, { size: 18, color: '#6b7280' });
    write(value, 555, 778 + i * 52, { bold: true, align: 'right', max: 360 });
  });
  write(event.eventName, 304, 1108, { size: 24, bold: true, align: 'center', max: 500 });
  write(`${day(event.eventStartDateTime)} ${time(event.eventStartDateTime)}`, 304, 1138, { size: 18, align: 'center' });
  write(segment.name, 66, 1205, { bold: true, max: 320 });
  write(time(event.eventStartDateTime), 442, 1232, { bold: true });
  drawQr(g, `GOBCB-DEMO|${ticket.ticketNumber}|${booking.orderNumber}`, 157, 284, 294);
  g.save();
  g.translate(304, 610);
  g.fillStyle = '#ba1a1ae6';
  g.fillRect(-210, -26, 420, 36);
  write('DEMO · NOT VALID FOR ENTRY', 0, 0, { size: 22, bold: true, color: '#fff', align: 'center', max: 400 });
  g.restore();
  return pdfOf(canvas);
}

function invoicePdf(booking: any, user: any): Uint8Array {
  const { canvas, g, write } = pen(800, 1131);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 800, 1131);
  g.fillStyle = '#006a4e';
  g.fillRect(0, 0, 800, 110);
  write('GoBCB · Invoice', 40, 68, { size: 34, bold: true, color: '#fff' });
  write(`${booking.orderNumber} · DEMO, not a real receipt`, 40, 160, { bold: true, color: '#ba1a1a' });
  const rows: Array<[string, string]> = [
    ['Customer', `${user.name} (${user.phone})`],
    ['Match', booking.eventDetails.eventName],
    ['Venue', booking.venueDetails.venueName],
    ['Gallery / Block / Level', `${booking.venueDetails.gallery} / ${booking.venueDetails.block} / ${booking.venueDetails.level}`],
    ['Seats', booking.seats || 'Free seating'],
    ['Tickets', `${booking.numberOfSeats} × ${money(booking.pricePerSeat)}`],
    ['Discount', money(booking.discount)],
    ['Promo discount', booking.promoCode ? `${money(booking.promoDiscount)} (${booking.promoCode})` : money(0)],
    ['Service charge', money(booking.platformCharge)],
    ['VAT', money(booking.vat)],
    ['Total', money(booking.totalCharge)],
    ['Paid with', booking.paymentMethod || '-'],
    ['Transaction ID', booking.transactionId || '-'],
  ];
  rows.forEach(([label, value], i) => {
    const y = 220 + i * 48;
    write(label, 40, y, { color: '#6b7280', max: 280 });
    write(value, 760, y, { bold: true, align: 'right', max: 460 });
    g.fillStyle = '#919eab3d';
    g.fillRect(40, y + 16, 720, 1);
  });
  return pdfOf(canvas);
}

const pdfBlob = (bytes: Uint8Array) => new Blob([bytes], { type: 'application/pdf' });

export async function buildFile(file: { kind: string; data: any }): Promise<Blob> {
  const { kind, data } = file;
  if (kind === 'attachment') return (await fetch(data.attachmentData)).blob();
  if (kind === 'invoice') return pdfBlob(invoicePdf(data.booking, data.user));
  if (kind === 'ticket') return pdfBlob(await ticketPdf(data.booking, data.booking.tickets.find((t: any) => t.ticketNumber === data.ticketNumber)));
  const files = [];
  for (const ticket of data.booking.tickets) {
    files.push({ name: `${ticket.ticketNumber}.pdf`, bytes: await ticketPdf(data.booking, ticket) });
  }
  return new Blob([zipFiles(files)], { type: 'application/zip' });
}

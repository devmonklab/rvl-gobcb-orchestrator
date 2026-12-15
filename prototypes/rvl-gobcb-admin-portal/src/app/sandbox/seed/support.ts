// GOBCB sandbox — seed: customer issues with their conversations.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Runs after the bookings seed: every issue hangs off a `userBookingOrders` row.
// If no orders exist yet (check tools, early boot) it exits quietly.

import { SandboxDb, Row } from '../db';
import { pad } from '../rules/tickets';
import { DEMO_PORTAL_USER } from './users';
import { seededRandom, pick } from '../rules/convert';

/** A small inline SVG "screenshot" the attachment download returns as a file. */
const paymentProof = (orderNumber: string): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="200" viewBox="0 0 420 200"><rect width="420" height="200" fill="#f1f5f9"/><rect x="12" y="12" width="396" height="176" rx="10" fill="#ffffff" stroke="#cbd5e1"/><text x="28" y="48" font-family="Arial" font-size="15" font-weight="700" fill="#0f172a">Payment receipt — ${orderNumber}</text><text x="28" y="80" font-family="Arial" font-size="13" fill="#334155">Amount: 2,400.00 BDT</text><text x="28" y="104" font-family="Arial" font-size="13" fill="#334155">Status: Transaction successful</text><text x="28" y="128" font-family="Arial" font-size="13" fill="#334155">Method: bKash (Merchant)</text><text x="28" y="164" font-family="Arial" font-size="11" fill="#64748b">GOBCB ETP — demo screenshot</text></svg>`,
  )}`;

interface IssueTemplate {
  category: string;
  subject: string;
  /** Customer opening line. */
  description: string;
  /** Conversation after the opening message; C = customer, S = support. */
  thread: ['C' | 'S', string][];
}

const TEMPLATES: IssueTemplate[] = [
  {
    category: 'Payment deducted, tickets not issued',
    subject: 'Paid but no tickets received',
    description: 'I paid for the order but I have not received my tickets yet. Please check the payment and issue them as soon as possible.',
    thread: [
      ['S', 'Thank you for reaching out. We are checking your payment status with the gateway and will update you shortly.'],
      ['C', 'Please hurry, the match is only two days away.'],
      ['S', 'Your payment is confirmed and the tickets have been reissued to your account. Sorry for the delay.'],
    ],
  },
  {
    category: 'Duplicate charge',
    subject: 'Charged twice for one order',
    description: 'My card was charged twice for the same order. Please refund the extra amount.',
    thread: [
      ['S', 'We can see two transactions for this order from our side as well. The extra charge will be refunded within 5 working days.'],
      ['C', 'Okay, please confirm once it is done.'],
      ['S', 'The refund of the duplicate charge has been initiated. You will get an SMS when it reaches your bank.'],
    ],
  },
  {
    category: 'Wrong seat allocated',
    subject: 'Tickets show the wrong stand',
    description: 'I selected Gallery B seats but my tickets show a different stand. Please correct my seats.',
    thread: [
      ['S', 'Sorry about that. Could you tell us which stand and seat numbers you selected during booking?'],
      ['C', 'I selected seats G-A07 and G-A08 in the Southern Gallery.'],
      ['S', 'We have moved your tickets to the seats you selected. The updated tickets are available in your account.'],
    ],
  },
  {
    category: 'Unable to download ticket',
    subject: 'Ticket download keeps failing',
    description: 'I cannot download my ticket. The download button keeps failing on my phone.',
    thread: [
      ['S', 'Please make sure your app is updated to the latest version. We have also re-generated your ticket from our side.'],
      ['C', 'It still does not work for me.'],
      ['S', 'We have sent the ticket to your email as well. Please check your inbox and the spam folder.'],
    ],
  },
  {
    category: 'Tickets not received',
    subject: 'Order confirmed but nothing delivered',
    description: 'I bought tickets yesterday but nothing has arrived. Not even a confirmation email.',
    thread: [
      ['S', 'Your order is marked as paid. The tickets are being generated and will appear in your account shortly.'],
      ['S', 'Your tickets are now available for download. Thank you for your patience.'],
    ],
  },
];

export function seedSupport(db: SandboxDb): void {
  const orders = db.table('userBookingOrders').rows;
  if (!orders.length) return;

  const random = seededRandom(20261212);
  const issues = db.table('userIssues');
  const messages = db.table('userIssueMessages');
  const now = Date.now();

  // 8-10 issues, the first five open and the rest resolved.
  const count = Math.min(9, Math.max(orders.length, 8));
  for (let index = 0; index < count; index += 1) {
    const order = orders[index % orders.length];
    const template = TEMPLATES[index % TEMPLATES.length];
    const status = index < 5 ? 'Open' : 'Resolved';
    const createdAt = new Date(now - (index + 2) * 24 * 60 * 60 * 1000);

    const issue = issues.insert({
      programId: order.programId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      customerName: order.customerName,
      phone: order.customerPhone,
      subject: template.subject,
      description: template.description,
      category: template.category,
      status,
      feedback: status === 'Resolved' ? pick(random, ['Refund processed.', 'Seats corrected.', 'Tickets reissued.', 'Duplicate charge refunded.']) : '',
      createdAt: createdAt.toISOString(),
      updatedAt: new Date(createdAt.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(),
    });
    issue.issueNumber = `ISS-${pad(issue.id, 5)}`;

    const withAttachment = index % TEMPLATES.length === 1; // the duplicate-charge issue carries a screenshot
    const steps: ('C' | 'S')[] = ['C', ...template.thread.map(([who]) => who)];
    const lines: string[] = [template.description, ...template.thread.map(([, text]) => text)];
    const lastCustomerStep = steps.reduce((last, who, step) => (who === 'C' ? step : last), 0);
    let at = createdAt.getTime();
    steps.forEach((who, step) => {
      at += (20 + step * 25) * 60 * 1000;
      const row: Row = {
        issueId: issue.id,
        senderRole: who === 'C' ? 'Customer' : 'Support',
        senderName: who === 'C' ? order.customerName : 'Support Team',
        message: lines[step],
        attachmentName: '',
        // Support has read everything it sent; on an open issue the customer's latest
        // message stays unread, so the unread badge has something to show.
        isRead: status === 'Resolved' || who === 'S' ? true : step !== lastCustomerStep,
        createdAt: new Date(at).toISOString(),
      };
      if (withAttachment && step === 0) {
        row.attachmentName = 'payment-screenshot.svg';
        row.attachmentData = paymentProof(order.orderNumber);
      }
      messages.insert(row);
    });
  }

  // The demo buyer always has one open issue (the user apps show it in their Support screen).
  const mine = orders.find(o => o.userId === DEMO_PORTAL_USER.userId && o.status === 'Generated');
  if (mine && !issues.rows.some(i => i.userId === DEMO_PORTAL_USER.userId)) {
    const createdAt = now - 24 * 60 * 60 * 1000;
    const issue = issues.insert({
      programId: mine.programId, orderId: mine.id, orderNumber: mine.orderNumber, userId: mine.userId, customerName: mine.customerName, phone: mine.customerPhone,
      subject: 'Seat number differs from my selection', description: 'The seat number on my ticket looks different from what I selected.', category: 'Wrong seat',
      status: 'Open', feedback: '', createdAt: new Date(createdAt).toISOString(), updatedAt: new Date(createdAt + 52 * 60 * 1000).toISOString(),
    });
    issue.issueNumber = `ISS-${pad(issue.id, 5)}`;
    messages.insert({ issueId: issue.id, senderRole: 'Customer', senderName: mine.customerName, message: issue.description, attachmentName: '', isRead: true, createdAt: new Date(createdAt).toISOString() });
    messages.insert({ issueId: issue.id, senderRole: 'Support', senderName: 'Support Team', message: 'Thanks for reaching out. We are checking your booking.', attachmentName: '', isRead: true, createdAt: new Date(createdAt + 52 * 60 * 1000).toISOString() });
  }
}

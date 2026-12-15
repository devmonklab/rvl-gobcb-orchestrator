// GOBCB sandbox — seed: promo codes, discounts and the public site's settings and content.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Runs last: promo/gallery assignments read the events seed's rows at runtime, so it
// keeps working whatever the event list ends up being. "Now" is the real clock
// (2026-12-12); the fixed windows below keep one promo in each status badge state.

import { Row, SandboxDb } from '../db';

/** Wide banner placeholder as an inline SVG data URL, the way seed/programs.ts does badges. */
export const banner = (label: string, color: string, width = 660, height = 160): string =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" rx="12" fill="${color}"/><text x="28" y="${height / 2 + 8}" font-family="Arial,Helvetica,sans-serif" font-size="26" font-weight="700" fill="#ffffff">${label}</text></svg>`,
  )}`;

const PROMOS = [
  // Anchor promo from the manual: BPL30 for BPL 2027, 30 % off, active.
  { code: 'BPL30', name: 'BPL 30% Launch Offer', programId: 2, discountType: 1, discountValue: 30, start: '2026-11-01T00:00:00', end: '2027-01-31T23:59:59', totalUsageLimit: 500, limitPerUser: 2, usedCount: 42, appliedTo: 1, assign: 1 },
  // Upcoming — the window has not opened yet.
  { code: 'BPLEARLY', name: 'BPL Early Access', programId: 2, discountType: 1, discountValue: 20, start: '2027-03-01T00:00:00', end: '2027-04-30T23:59:59', totalUsageLimit: 200, limitPerUser: 1, usedCount: 0, appliedTo: 1, assign: 1 },
  // Expired — the window already closed.
  { code: 'BDSL10', name: 'BDSL Series Opening', programId: 1, discountType: 1, discountValue: 10, start: '2026-10-01T00:00:00', end: '2026-11-30T23:59:59', totalUsageLimit: 300, limitPerUser: 3, usedCount: 118, appliedTo: 1, assign: 1 },
  // LimitReached — the usage limit is exhausted.
  { code: 'BDWIFIX', name: 'BDWI Fixed 200 Off', programId: 3, discountType: 2, discountValue: 200, start: '2026-11-01T00:00:00', end: '2027-02-28T23:59:59', totalUsageLimit: 100, limitPerUser: 1, usedCount: 100, appliedTo: 2, assign: 1 },
  // Gallery-assigned active promo, so the Gallery label style appears too.
  { code: 'BDSLGRY', name: 'BDSL Gallery Discount', programId: 1, discountType: 1, discountValue: 15, start: '2026-12-01T00:00:00', end: '2027-01-31T23:59:59', totalUsageLimit: 150, limitPerUser: 2, usedCount: 12, appliedTo: 1, assign: 2 },
];

const DISCOUNTS = [
  { name: 'Early Bird 15%', programId: 2, discountType: 1, discountValue: 15, start: '2026-12-01T00:00:00', end: '2027-01-15T23:59:59', assign: 1 },
  { name: 'Group Booking Discount', programId: 1, discountType: 2, discountValue: 100, start: '2027-01-05T00:00:00', end: '2027-02-05T23:59:59', assign: 1 },
  { name: 'Season Closing Offer', programId: 3, discountType: 1, discountValue: 25, start: '2026-10-20T00:00:00', end: '2026-11-30T23:59:59', assign: 1 },
];

const FAQS: [string, string][] = [
  ['How do I buy tickets?', '<p>Pick a match from the home page, choose your gallery and seats, and pay with bKash, cards or SSLCommerz. Your tickets appear in My Bookings right after payment.</p>'],
  ['When do I receive my tickets?', '<p>Electronic tickets are issued as soon as the payment gateway confirms your order. They are available under My Bookings → Download.</p>'],
  ['Can I get a refund?', '<p>Tickets are non-refundable unless a match is officially cancelled. In that case the refund is processed to the original payment method within 10 working days.</p>'],
  ['What do I need to enter the stadium?', '<p>Bring the QR code of your ticket (printed or on your phone) and the NID you booked with. Gates open two hours before the first ball.</p>'],
];

const TERMS = [
  '<h3>1. Tickets</h3><p>A ticket admits one person only and is valid for the date and match printed on it. Lost or damaged tickets cannot be replaced.</p>',
  '<h3>2. Payments</h3><p>Orders are confirmed only after the payment gateway settles the amount. A failed gateway transaction does not reserve seats.</p>',
  '<h3>3. Conduct</h3><p>The Bangladesh Cricket Board may refuse entry or eject a spectator for behaviour that breaches the stadium code of conduct.</p>',
].join('\n');

const PRIVACY = [
  '<h3>Data we collect</h3><p>We collect your name, phone number, email and NID details to issue tickets and verify entry.</p>',
  '<h3>How we use it</h3><p>Your data is used for ticketing, gate verification and order support only. We never sell personal data to third parties.</p>',
  '<h3>Retention</h3><p>Booking records are kept for five years for audit purposes, then deleted.</p>',
].join('\n');

export function seedSite(db: SandboxDb): void {
  const now = new Date().toISOString();
  const seedBy = 'Mahmudul Hasan';
  const mediaBy = 'Farhana Akter';

  // ---- promo codes & discounts -------------------------------------------------
  for (const promo of PROMOS) {
    // Assign the program's events as they exist right now (empty until the events seed runs).
    const events = db.table('events').where(e => Number(e.programId) === promo.programId);
    const eventIds = events.map(e => e.id);
    let galleryIds: number[] = [];
    let venueEventGalleryNames: Row[] = [];
    if (promo.assign === 2 && events.length) {
      const details = db.table('eventVenueDetails').where(d => d.eventId === events[0].eventId || d.eventId === events[0].id);
      galleryIds = [...new Set(details.map(d => d.venueGalleryId))].slice(0, 2);
      venueEventGalleryNames = galleryIds.map(galleryId => {
        const detail = details.find(d => d.venueGalleryId === galleryId);
        const venue = db.table('venues').get(detail?.venueId);
        // The UI builds this label as "<venue short name>-<event name>-<gallery name>".
        return {
          promoCodeAssignId: 0,
          venueId: detail?.venueId ?? 0,
          eventId: detail?.eventId ?? events[0].eventId,
          galleryId,
          venueEventGalleryName: detail ? `${venue?.shortName ?? ''}-${events[0].name}-${detail.galleryName}` : `${galleryId}`,
        };
      });
    }
    db.table('promoCodes').insert({
      code: promo.code,
      name: promo.name,
      programId: promo.programId,
      discountType: promo.discountType,
      discountValue: promo.discountValue,
      startDateTime: promo.start,
      endDateTime: promo.end,
      totalUsageLimit: promo.totalUsageLimit,
      limitPerUser: promo.limitPerUser,
      usedCount: promo.usedCount,
      discountAppliedTo: promo.appliedTo,
      assignType: promo.assign,
      eventIds,
      galleryIds,
      venueEventGalleryNames,
      isActive: true,
      createdAt: '2026-11-15T10:00:00',
      createdBy: seedBy,
      updatedAt: now,
      updatedBy: seedBy,
    });
  }

  for (const discount of DISCOUNTS) {
    const events = db.table('events').where(e => Number(e.programId) === discount.programId);
    db.table('discounts').insert({
      name: discount.name,
      programId: discount.programId,
      discountType: discount.discountType,
      discountValue: discount.discountValue,
      startDateTime: discount.start,
      endDateTime: discount.end,
      discountAssignType: discount.assign,
      eventIds: events.map(e => e.id),
      galleryIds: [],
      venueEventGalleryNames: [],
      isActive: true,
      createdAt: '2026-11-15T10:00:00',
      createdBy: seedBy,
      updatedAt: now,
      updatedBy: seedBy,
    });
  }

  // ---- landing page images (media configuration + content editor) ---------------
  const pages = db.table('landingPageImages');
  let pageId = 0;
  const addPage = (row: Row): void => {
    pageId += 1;
    pages.insert({
      id: pageId,
      title: '',
      description: '',
      actionUrl: '',
      imageUrl: '',
      isPublished: true,
      createdBy: mediaBy,
      createdAt: '2026-11-18T12:00:00',
      updatedBy: mediaBy,
      updatedAt: now,
      ...row,
    });
  };

  // Hero banner: two, so the reorder and publish toggles have something to do.
  addPage({ type: 'Hero', title: 'Tigers in Action', description: 'Follow every ball of the 2027 season live at the stadium.', actionUrl: 'https://gobcb.example.com/fixtures', imageUrl: banner('BANGLADESH CRICKET — 2027 SEASON', '#006A4E', 1320, 380), displayOrder: 1, isPublished: true });
  addPage({ type: 'Hero', title: 'Book Your Seat Now', description: 'BPL 2027 tickets are on sale for all six franchises.', actionUrl: 'https://gobcb.example.com/bpl', imageUrl: banner('BPL 2027 — TICKETS ON SALE', '#B5121B', 1320, 380), displayOrder: 2, isPublished: false });
  addPage({ type: 'Sponsors', title: 'Our Sponsors', imageUrl: banner('PROUD SPONSORS OF BANGLADESH CRICKET', '#1D4ED8', 1200, 220), displayOrder: 1 });
  addPage({ type: 'Graffiti', title: 'Stadium Graffiti', imageUrl: banner('ROAR FOR THE TIGERS', '#B45309', 900, 300), displayOrder: 1 });
  addPage({ type: 'Advertisement', title: 'Official Bank Partner', imageUrl: banner('PAY WITH YOUR FAVOURITE WALLET', '#0F766E', 1200, 180), displayOrder: 1 });
  addPage({ type: 'Gallery_Page_Segment_1', title: 'Match Day Moments', imageUrl: banner('MATCH DAY MOMENTS', '#4338CA', 600, 400), displayOrder: 1 });
  addPage({ type: 'Gallery_Page_Segment_1', title: 'Match Day Moments', imageUrl: banner('CROWD & COLOURS', '#4338CA', 600, 400), displayOrder: 2 });
  addPage({ type: 'Gallery_Page_Segment_2', title: 'Fan Zone', imageUrl: banner('FAN ZONE', '#9D174D', 600, 400), displayOrder: 1 });
  addPage({ type: 'Gallery_Page_Segment_2', title: 'Fan Zone', imageUrl: banner('STADIUM VIEWS', '#9D174D', 600, 400), displayOrder: 2 });
  addPage({ type: 'Contact_Us', title: 'Contact Us', description: 'Sher-e-Bangla National Cricket Stadium, Mirpur, Dhaka 1216. Hotline: 09612 345678.', imageUrl: banner('CONTACT THE BCB TICKETING DESK', '#065F46', 800, 300), displayOrder: 1 });
  addPage({ type: 'Registration', title: 'Create Your Account', description: 'Register with your phone number to buy tickets and manage bookings.', imageUrl: banner('REGISTER IN TWO MINUTES', '#312E81', 800, 340), displayOrder: 1 });

  // Content editor pages reuse the same table with their own type.
  FAQS.forEach(([title, description], index) => addPage({ type: 'FAQ', title, description, displayOrder: index + 1 }));
  addPage({ type: 'Notice', title: 'Ticket Sales Open', description: 'BPL 2027 ticket sales open on 20 December 2026, 10:00 AM.', displayOrder: 1 });
  addPage({ type: 'Notice', title: 'Gate Entry Policy', description: 'Carry the NID used during booking. Gates close 30 minutes after the first ball.', displayOrder: 2 });
  addPage({ type: 'Terms_Condition', title: 'Terms & Conditions', description: TERMS, displayOrder: 1 });
  addPage({ type: 'Privacy_Policy', title: 'Privacy Policy', description: PRIVACY, displayOrder: 1 });

  // ---- header/footer and social media ------------------------------------------
  db.table('headerFooter').insert({
    id: 1,
    brandImageUrl: banner('GOBCB ETP', '#006A4E', 160, 56),
    poweredByImageUrl: banner('Powered by RVL', '#334155', 150, 44),
    facebookUrl: 'https://facebook.com/bangladeshcricket',
    instagramUrl: 'https://instagram.com/bangladeshcricket',
    linkedInUrl: 'https://linkedin.com/company/bangladesh-cricket-board',
    twitterUrl: 'https://x.com/bangladeshcricket',
    title: 'Bangladesh Cricket Board',
    phoneNumber: '+880 2 5566 1234',
    email: 'support@gobcb.example.com',
    officeAddress: 'Sher-e-Bangla National Cricket Stadium, Mirpur, Dhaka 1216',
    updatedAt: now,
    updatedBy: mediaBy,
  });

  db.table('socialMediaSettings').insert({
    id: 1,
    facebookUrl: 'https://facebook.com/bangladeshcricket',
    instagramUrl: 'https://instagram.com/bangladeshcricket',
    linkedInUrl: 'https://linkedin.com/company/bangladesh-cricket-board',
    twitterUrl: 'https://x.com/bangladeshcricket',
    updatedAt: now,
    updatedBy: mediaBy,
  });

  // ---- general notices (Program Settings → Notice) ------------------------------
  const notices = [
    { programId: 1, description: '<p>BDSL 2027 ticket sales start on 12 January 2027 at 12:00 PM.</p>', isPublished: true },
    { programId: 2, description: '<p>BPL 2027 early-bird tickets are limited to 4 per account.</p>', isPublished: true },
    { programId: 3, description: '<p>The BDWI Test Series ticket counter at Mirpur moves to Gate 2 from December.</p>', isPublished: false },
  ];
  for (const notice of notices) {
    db.table('generalNotices').insert({
      programId: notice.programId,
      description: notice.description,
      startDateTime: '2026-12-01T09:00:00',
      endDateTime: '2027-01-31T23:59:59',
      isPublished: notice.isPublished,
      createdAt: '2026-11-25T11:00:00',
      createdBy: seedBy,
      updatedAt: now,
      updatedBy: seedBy,
    });
  }

  // ---- ticket pricing content (public site price table) -------------------------
  // Each attribute is a gallery with the lowest price among its sellable levels, read from the program's
  // venue prices (the events seed ran first), so this table always agrees with what the apps charge.
  const venueNames: Record<number, string> = { 1: 'Mirpur Cricket Stadium', 2: 'Zahur Ahmed Chowdhury Stadium', 3: 'Sylhet International Cricket Stadium' };
  const pricingRows: [number, number][] = [
    // [programId, venueId]
    [1, 1],
    [2, 1],
    [2, 3],
  ];
  let pricingId = 0;
  let attributeId = 0;
  for (const [programId, venueId] of pricingRows) {
    const program = db.table('programs').get(programId);
    const levels = db.table('programVenueDetails').where(d => d.programId === programId && d.venueId === venueId && d.isLevelSellable && d.pricePerSeat > 0);
    const galleries = db.table('venueGalleries')
      .where(g => g.venueId === venueId && levels.some(d => d.venueGallaryId === g.id))
      .map(g => ({ name: g.name, price: Math.min(...levels.filter(d => d.venueGallaryId === g.id).map(d => d.pricePerSeat)) }));
    pricingId += 1;
    db.table('ticketPricing').insert({
      programId,
      programName: program?.name ?? `Program ${programId}`,
      venueId,
      venueName: venueNames[venueId],
      isPublished: pricingId !== 2,
      // Attribute ids are unique across the table (the backend holds one attribute sequence).
      attributes: galleries.map((gallery, index) => ({
        id: ++attributeId,
        ticketPricingId: pricingId,
        attributeName: gallery.name || `Gallery ${index + 1}`,
        attributePrice: gallery.price,
      })),
      createdAt: '2026-11-30T09:00:00',
      createdBy: seedBy,
      updatedAt: now,
      updatedBy: seedBy,
    });
  }

  // ---- currencies ----------------------------------------------------------------
  db.table('currencies').insertMany([
    { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', isActive: true },
    { code: 'USD', name: 'US Dollar', symbol: '$', isActive: true },
  ]);
}

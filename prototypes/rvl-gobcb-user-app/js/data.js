// Mock data. The real app gets all of this from the backend.
const DEMO = { phone: '1700000011', password: 'Demo@1234', otp: '123456', promo: 'CRICKET10' };
const VENUE_DHAKA = { venueLocation: 'Sher-e-Bangla National Cricket Stadium', district: 'Dhaka' };
const VENUE_CTG = { venueLocation: 'Zahur Ahmed Chowdhury Stadium', district: 'Chattogram' };
const TEAMS = {
  dhaka: ['Dhaka Capitals', 'dhaka.png'], rangpur: ['Rangpur Riders', 'rangpur_riders.png'],
  barishal: ['Fortune Barishal', 'fortune_barishal.png'], khulna: ['Khulna Tigers', 'khulna_tigers.png'],
  ctg: ['Chattogram Kings', 'chattogram_challengers.png'], sylhet: ['Sylhet Strikers', 'sylhet.png'],
};

function day(offset, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function match(a, b, offset, hour, img) {
  return { eventType: 'sport', title: `${TEAMS[a][0]} vs ${TEAMS[b][0]}`, team1Name: TEAMS[a][0], team1Logo: TEAMS[a][1],
    team2Name: TEAMS[b][0], team2Logo: TEAMS[b][1], startTime: day(offset, hour), endTime: day(offset, hour + 3, 30), imgUrl: img };
}

const EVENTS = [
  { id: 'e1', eventName: 'BPL Match Day 1', location: VENUE_DHAKA, availability: 'available', price: 200, img: 'carousel_content.png', duration: 480,
    subEvents: [match('dhaka', 'rangpur', 3, 13, 'carousel_content.png'), match('barishal', 'khulna', 3, 18, 'sports.png')] },
  { id: 'e2', eventName: 'BPL Match Day 2', location: VENUE_DHAKA, availability: 'limited', price: 300, img: 'sports.png', duration: 480,
    subEvents: [match('ctg', 'sylhet', 5, 13, 'sports.png'), match('dhaka', 'khulna', 5, 18, 'carousel_content.png'), match('rangpur', 'barishal', 5, 21, 'sports.png')] },
  { id: 'e3', eventName: 'Victory Day Concert', location: VENUE_CTG, availability: 'soldOut', price: 500, img: 'concert.png', duration: 210,
    subEvents: [{ eventType: 'concert', title: 'Victory Day Concert — Live Night', startTime: day(9, 17), endTime: day(9, 20, 30), imgUrl: 'concert.png' }] },
].map((e) => ({ ...e, startTime: e.subEvents[0].startTime }));

const PRICING = [
  { eventName: 'BPL Match Day 1', venueName: VENUE_DHAKA.venueLocation, rows: [['Grand Stand', 2000], ['Club House', 1000], ['VIP Stand', 1500], ['International Gallery (East)', 800], ['Eastern Gallery', 300], ['Western Gallery', 300], ['General Gallery', 200]] },
  { eventName: 'BPL Match Day 2', venueName: VENUE_DHAKA.venueLocation, rows: [['Grand Stand', 2500], ['Club House', 1200], ['Eastern Gallery', 400], ['General Gallery', 300]] },
];

const level = (id, name, svgKey, pricePerSeat) => ({ id, name, svgKey, pricePerSeat, availableCapacity: 4 });
const block = (id, name, levels) => ({ id, name, svgKey: levels[0].svgKey.replace(/_(upper|lower)$/, ''), blockLevels: levels });
// svgKey is a substring of the stadium SVG path ids, exactly how the app highlights a selection.
const GALLERIES = [
  { id: 1, name: 'International Gallery (East)', svgKey: 'internationalGallery', systemDiscount: 5, galleryBlocks: [block(11, 'Block M', [level(111, 'Upper', 'internationalGallery_m_upper', 800), level(112, 'Lower', 'internationalGallery_m_lower', 700)])] },
  { id: 2, name: 'Eastern Gallery', svgKey: 'eastern', galleryBlocks: [
    block(21, 'Block L', [level(211, 'Upper', 'EasternlGallery_l_upper', 300), level(212, 'Lower', 'EasternlGallery_l_lower', 250)]),
    block(22, 'Block K', [level(221, 'Upper', 'EasternlGallery_k_upper', 300), level(222, 'Lower', 'EasternlGallery_k_lower', 250)])] },
  { id: 3, name: 'Western Gallery', svgKey: 'westernGallery', galleryBlocks: [block(31, 'Western', [level(311, 'Row A', 'westernGallery', 300)])] },
  { id: 4, name: 'Grand Stand', svgKey: 'grandStand', galleryBlocks: [block(41, 'Grand Stand', [level(411, 'Row A', 'grandStand', 2000)])] },
  { id: 5, name: 'General Gallery', svgKey: 'generalGallery', galleryBlocks: [block(51, 'General', [level(511, 'Row A', 'generalGallery', 200)])] },
];
const CHARGES = { vatPct: 15, vatInclusive: true, scPct: 2, promoPct: 10 };
const SEATS = Array.from({ length: 32 }, (_, i) => ({ seatNumber: `${'ABCD'[i >> 3]}${(i % 8) + 1}`, booked: [0, 3, 9, 10, 17, 26].includes(i) }));

function seedBookings() {
  const base = { eventId: 'e1', userName: 'Tanvir Ahmed', userContact: '+8801700000011', gallery: 'Eastern Gallery', block: 'Block L', row: 'Upper', pricePerSeat: 260.87, discount: 0, promoDiscount: 0, promoCode: '', serviceCharge: 10.43, totalVat: 79.83, totalCharge: 612, method: 'bKash', oneIdSync: 'notSynced' };
  const make = (orderId, status, age, seats, more = {}) => ({ ...base, orderId, status, bookingDate: day(-age, 11, 24), txnId: `TXN${orderId.slice(3)}8842`, subTotal: 521.74,
    tickets: seats.map((seat, i) => ({ seat, ticketId: `${orderId.slice(3)}-00${i + 1}`, holderName: i ? '' : 'Tanvir Ahmed', holderPhone: i ? '' : '01700000011' })), ...more });
  return [
    make('BK-1001', 'generated', 2, ['A2', 'A3']),
    make('BK-1002', 'paid', 1, ['B1', 'B2']),
    make('BK-1003', 'cancelled', 8, ['C4', 'C5']),
  ];
}

function seedIssues() {
  return [{ issueNumber: 'ISS-2043', orderNumber: 'BK-1001', createdAt: day(-1, 15, 10), updatedAt: day(-1, 16, 2), status: 'Pending', messages: [
    { me: true, name: 'Tanvir Ahmed', text: 'The seat number on my ticket looks different from what I selected.', time: day(-1, 15, 10) },
    { me: false, name: 'Support Admin', text: 'Thanks for reaching out. We are checking your booking.', time: day(-1, 16, 2) },
  ] }];
}

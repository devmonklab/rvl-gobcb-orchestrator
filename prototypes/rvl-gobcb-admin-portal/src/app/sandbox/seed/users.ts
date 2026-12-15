// GOBCB sandbox — seed: portal users (regular admins, ticket checkers, seller agents).
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Names and numbers are fictional. `userId` is the Cognito sub the pages key rows on.
// Runs BEFORE the events seed, which assigns these checkers to entry gates.

import { SandboxDb } from '../db';

const CHECKERS: [string, string, string][] = [
  // [name, phone (10 local digits), email]
  ['Karim', '01711010001', 'karim.checker@gobcb.example.com'],
  ['Rahim Uddin', '01711010002', 'rahim.checker@gobcb.example.com'],
  ['Jamal Hossain', '01711010003', 'jamal.checker@gobcb.example.com'],
  ['Sabbir Ahmed', '01711010004', 'sabbir.checker@gobcb.example.com'],
  ['Tanvir Islam', '01711010005', 'tanvir.checker@gobcb.example.com'],
  ['Rafiq Chowdhury', '01711010006', 'rafiq.checker@gobcb.example.com'],
  ['Hasan Mahmud', '01711010007', 'hasan.checker@gobcb.example.com'],
  ['Imran Khan', '01711010008', 'imran.checker@gobcb.example.com'],
  ['Sohel Rana', '01711010009', 'sohel.checker@gobcb.example.com'],
  ['Jahid Hasan', '01711010010', 'jahid.checker@gobcb.example.com'],
];

const ADMIN_USERS: [string, string, string, string, string, boolean][] = [
  // [name, email, role list, program ids ("" = every program), phone, isActive]
  ['Farhana Rahman', 'farhana.rahman@gobcb.example.com', 'event_manager', '1,2', '01811020001', true],
  ['Mizanur Rahman', 'mizanur.rahman@gobcb.example.com', 'ticket_manager', '1,3', '01811020002', true],
  ['Salma Khatun', 'salma.khatun@gobcb.example.com', 'customer_support', '1,2,3', '01811020003', true],
  ['Arif Mahmud', 'arif.mahmud@gobcb.example.com', 'ticket_operator', '2', '01811020004', false],
  ['Rownak Jahan', 'rownak.jahan@gobcb.example.com', 'event_manager,ticket_manager', '', '01811020005', true],
  ['Nazmul Hassan', 'nazmul.hassan@gobcb.example.com', 'admin', '', '01811020006', false],
];

const AGENT_USERS: [string, string, string, string, string, string][] = [
  // [name, companyName, companyBranch, branchLocation, phone, email]
  ['Rubel Miah', 'Nagorizon Ticket House', 'Mirpur Branch', 'Dhaka', '01911030001', 'rubel.nagorizon@example.com'],
  ['Shapla Akter', 'Shohoj Ticket Point', 'Dhanmondi Branch', 'Dhaka', '01911030002', 'shapla.shohoj@example.com'],
  ['Nayeem Chowdhury', 'Stadium Corner Sales', 'Zindabazar Branch', 'Sylhet', '01911030003', 'nayeem.stadium@example.com'],
  ['Mahbub Alam', 'Port City Agencies', 'Agrabad Branch', 'Chattogram', '01911030004', 'mahbub.portcity@example.com'],
  ['Jesmin Sultana', 'Green Ticket Desk', 'Uttara Branch', 'Dhaka', '01911030005', 'jesmin.greenticket@example.com'],
  ['Alamin Sheikh', 'Crick Bazaar Sales', 'Bashundhara Branch', 'Dhaka', '01911030006', 'alamin.crickbazaar@example.com'],
];

/**
 * The buyer every end-user prototype signs in as (user portal and user app: phone 1700000011).
 * Some of the seeded orders below belong to this account, so the admin portal, user portal and
 * user app all show the same orders, tickets and support issue.
 */
export const DEMO_PORTAL_USER = {
  userId: 'sandbox-user-demo',
  name: 'Tanvir Ahmed',
  phone: '+8801700000011',
  email: 'tanvir.ahmed@example.com',
  password: 'Demo@1234',
  address: 'House 12, Road 5, Dhanmondi, Dhaka',
  dob: '1994-03-18',
  verificationType: 'NID',
  verificationId: '1994123456789',
};

const sub = (prefix: string, index: number): string => `${prefix}-${String(index).padStart(2, '0')}`;

export function seedUsers(db: SandboxDb): void {
  const createdAt = '2026-11-20T09:00:00';
  CHECKERS.forEach(([name, phone, email], index) => {
    db.table('ticketCheckers').insert({
      userId: sub('sandbox-checker', index + 1),
      name,
      phone: `+880${phone}`,
      email,
      // The last checker starts disabled so the Enable action has a target.
      isActive: index < 9,
      createdAt,
    });
  });

  db.table('portalUsers').insert({ ...DEMO_PORTAL_USER, createdAt });

  ADMIN_USERS.forEach(([name, email, role, programIds, phone, isActive], index) => {
    db.table('adminUsers').insert({
      userId: sub('sandbox-admin', index + 1),
      name,
      email,
      role,
      programIds,
      phone: `+880${phone}`,
      isActive,
      createdAt,
    });
  });

  AGENT_USERS.forEach(([name, companyName, companyBranch, branchLocation, phone, email], index) => {
    db.table('agentUsers').insert({
      userId: sub('sandbox-agent', index + 1),
      name,
      phone: `+880${phone}`,
      email,
      companyName,
      companyBranch,
      branchLocation,
      isActive: index < 5,
      createdAt,
    });
  });
}

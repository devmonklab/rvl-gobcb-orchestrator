// GOBCB sandbox — demo accounts standing in for the Cognito user pool.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Mirrors the identities the platform's local user pool seeds (docs/cognito-learning.html):
// one phone per role, plus a combined event + ticket manager. The login steps stay the
// real ones (phone → SMS OTP → password); the OTP is always 123456 and no SMS is sent.
// Passwords can be changed through the app and are restored by "Reset demo data".

export const DEMO_PASSWORD = 'Demo@1234';
export const DEMO_OTP = '123456';

/** Where the signed-in phone is kept, so a page reload stays signed in like a real session. */
const SESSION_KEY = 'gobcb-session';

export interface DemoAccount {
  /** E.164 phone, as Cognito stores it. */
  phone: string;
  name: string;
  designation: string;
  /** `custom:role` */
  roles: string[];
  /** `custom:program_ids` — empty means every program (Super Admin). */
  programIds: number[];
  password: string;
}

const accounts: DemoAccount[] = [
  { phone: '+8801700000001', name: 'Mahmudul Hasan', designation: 'Super Admin', roles: ['admin'], programIds: [], password: DEMO_PASSWORD },
  { phone: '+8801700000002', name: 'Farhana Akter', designation: 'Event Manager', roles: ['event_manager'], programIds: [1, 2, 3], password: DEMO_PASSWORD },
  { phone: '+8801700000003', name: 'Mehedi Hasan', designation: 'Ticket Manager', roles: ['ticket_manager'], programIds: [1, 2, 3], password: DEMO_PASSWORD },
  { phone: '+8801700000004', name: 'Kamrul Huda', designation: 'BCB Personnel', roles: ['ticket_operator'], programIds: [1, 2, 3], password: DEMO_PASSWORD },
  { phone: '+8801700000005', name: 'Nusrat Jahan', designation: 'Customer Support', roles: ['customer_support'], programIds: [1, 2, 3], password: DEMO_PASSWORD },
  { phone: '+8801700000006', name: 'Shakib Rahman', designation: 'Event & Ticket Manager', roles: ['event_manager', 'ticket_manager'], programIds: [1, 2], password: DEMO_PASSWORD },
];

export const DEMO_ACCOUNTS: ReadonlyArray<Readonly<DemoAccount>> = accounts;

const DEFAULT_PROGRAM_IDS = accounts.map(a => [...a.programIds]);

/** Accepts the 10-digit local number or the full +880 form. */
export function normalizePhone(value: string): string {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.startsWith('880') ? `+${digits}` : `+880${digits}`;
}

export function findAccount(phone: string): DemoAccount | undefined {
  const normalized = normalizePhone(phone);
  return accounts.find(a => a.phone === normalized);
}

export const signIn = (phone: string, password: string): DemoAccount => {
  const account = findAccount(phone);
  if (!account) throw { code: 'UserNotFoundException' };
  if (account.password !== password) throw { code: 'NotAuthorizedException' };
  localStorage.setItem(SESSION_KEY, account.phone);
  return account;
};

export function signOut(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function currentAccount(): DemoAccount | null {
  const phone = localStorage.getItem(SESSION_KEY);
  return phone ? accounts.find(a => a.phone === phone) ?? null : null;
}

/** Comma-separated role string, exactly as `custom:role` and getCurrentUserRoles() return it. */
export function currentRoles(): string[] {
  return currentAccount()?.roles ?? [];
}

/** The Cognito user object the portal reads attributes from. */
export function currentUser() {
  const account = currentAccount();
  if (!account) return null;
  return {
    username: account.phone,
    attributes: {
      sub: `sandbox-${account.phone.slice(-10)}`,
      name: account.name,
      phone_number: account.phone,
      'custom:role': account.roles.join(','),
      'custom:program_ids': account.programIds.join(','),
    },
  };
}

/** Cognito's default policy: 8+ characters with lower, upper, digit and symbol. */
export function passwordMeetsPolicy(password: string): boolean {
  return typeof password === 'string' && password.length >= 8 && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
}

export const changePassword = (phone: string, oldPassword: string, newPassword: string): void => {
  const account = findAccount(phone);
  if (!account || account.password !== oldPassword) throw { code: 'NotAuthorizedException' };
  if (!passwordMeetsPolicy(newPassword)) throw { code: 'InvalidPasswordException' };
  account.password = newPassword;
};

/** Forgot-password step 2: OTP (123456) plus the new password. */
export const confirmPasswordReset = (phone: string, code: string, newPassword: string): void => {
  const account = findAccount(phone);
  if (!account) throw { code: 'UserNotFoundException' };
  if (code !== DEMO_OTP) throw { code: 'CodeMismatchException' };
  if (!passwordMeetsPolicy(newPassword)) throw { code: 'InvalidPasswordException' };
  account.password = newPassword;
};

/** Forgot password, last step: the user id the OTP check returned plus the new password. */
export const setPasswordByUserId = (userId: string, newPassword: string): void => {
  const account = accounts.find(a => `sandbox-${a.phone.slice(-10)}` === userId);
  if (!account) throw { code: 'UserNotFoundException' };
  if (!passwordMeetsPolicy(newPassword)) throw { code: 'InvalidPasswordException' };
  account.password = newPassword;
};

/** Assigns a new program to its creator; an empty list (Super Admin) already covers it. */
export function assignProgram(phone: string, programId: number): void {
  const account = findAccount(phone);
  if (account?.programIds.length) account.programIds.push(programId);
}

/** Restore the default passwords and program assignments (called by db.reset()). */
export function resetDemoPasswords(): void {
  accounts.forEach((account, i) => {
    account.password = DEMO_PASSWORD;
    account.programIds = [...DEFAULT_PROGRAM_IDS[i]];
  });
}

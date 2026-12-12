// GOBCB sandbox — HTTP route table standing in for the backend controllers.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// One entry per backend endpoint. Each route carries the roles its controller allows
// ([Authorize(Roles = …)]), so a forbidden call gets 403 like the real API. Anything
// without a route fails closed with 501 and a console warning — the list of
// "[GOBCB sandbox] unsupported" warnings is the coverage meter for what is not simulated yet.
//
// Path patterns: ":name" matches one segment, "#name" matches a numeric segment.

import { HttpErrorResponse, HttpEvent, HttpRequest, HttpResponse } from '@angular/common/http';
import { Observable, of, throwError } from 'rxjs';
import { catchError, delay, map, switchMap, tap } from 'rxjs/operators';
import { db } from './db';
import { currentAccount, currentRoles } from './auth';

export type Service = 'admin' | 'booking' | 'ticketing' | 'userissue';
export type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
export type Role = 'admin' | 'event_manager' | 'ticket_manager' | 'ticket_operator' | 'customer_support';

/** Role sets copied from the backend controllers. */
export const ROLES = {
  ADMIN: ['admin'] as Role[],
  /** Venues, Program, ProgramVenueDetails, ProgramSettings, Teams, TicketCheckerGate, RaffleDraw, ActivityLog. */
  ADMIN_EVENT: ['admin', 'event_manager'] as Role[],
  /** Dashboard. */
  ADMIN_OPERATOR: ['admin', 'ticket_operator'] as Role[],
  /** UserIssue. */
  ADMIN_SUPPORT: ['admin', 'customer_support'] as Role[],
  /** Events, EventsVenueDetails, TicketChecker, TicketAttributes, TicketLayoutConfigs. */
  EVENT_ACCESS: ['admin', 'event_manager', 'ticket_manager', 'ticket_operator'] as Role[],
  /** Users who see "Generate Tickets": everyone but customer support. */
  TICKET_SALES: ['admin', 'event_manager', 'ticket_manager', 'ticket_operator'] as Role[],
  ALL: ['admin', 'event_manager', 'ticket_manager', 'ticket_operator', 'customer_support'] as Role[],
};

/** Throw with an HTTP status and a title; the portal shows `error.error.title` in its toasts. */
export class HttpError extends Error {
  constructor(public status: number, title: string, public extra: Record<string, any> = {}) {
    super(title);
  }
}

export const notFound = (what: string): HttpError => new HttpError(404, `${what} not found.`, { responseMessage: `${what} not found.` });
export const badRequest = (message: string): HttpError => new HttpError(400, message, { responseMessage: message });

export interface Ctx {
  readonly method: Method;
  readonly service: Service;
  /** Path below /<service>/api/v1, starting with "/". */
  readonly path: string;
  /** Route parameters by name. */
  readonly params: Record<string, string>;
  readonly query: URLSearchParams;
  /** Request body: parsed JSON, or for multipart a plain object of the text fields. */
  readonly body: any;
  /** Multipart files by field name (last one wins for repeated names). */
  readonly files: Record<string, File>;
  /** Roles of the signed-in demo account. */
  readonly roles: string[];
  readonly account: { name: string; phone: string } | null;
  is(role: Role): boolean;
  /** Throw 403 unless the account has one of the roles — for checks finer than the route's. */
  allow(...roles: Role[]): void;
  /** Query string value, or the fallback. */
  q(name: string, fallback?: string): string;
  /** Query number, or the fallback when missing or not numeric. */
  n(name: string, fallback?: number): number;
  /** Numeric route parameter. */
  p(name: string): number;
  file(name: string): File | undefined;
}

export interface Route {
  service: Service;
  method: Method;
  regex: RegExp;
  keys: string[];
  label: string;
  roles: readonly Role[];
  handler: (ctx: Ctx) => unknown | Promise<unknown>;
}

const routes: Route[] = [];

function compile(pattern: string): { regex: RegExp; keys: string[] } {
  const keys: string[] = [];
  const source = pattern
    .split('/')
    .map(segment => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      if (segment.startsWith('#')) {
        keys.push(segment.slice(1));
        return '(\\d+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source}/?$`), keys };
}

/**
 * Register one endpoint. Earlier registrations win, so list static paths before
 * parameterised ones ("/events/list" before "/events/#id").
 */
export function route(
  service: Service,
  method: Method,
  pattern: string,
  roles: readonly Role[],
  handler: (ctx: Ctx) => unknown | Promise<unknown>,
): void {
  const { regex, keys } = compile(pattern);
  routes.push({ service, method, regex, keys, label: `${method} /${service}/api/v1${pattern}`, roles, handler });
}

/** Every registered endpoint, for the coverage list. */
export function registeredRoutes(): Route[] {
  return routes;
}

const SERVICE_PREFIX = /^\/(admin|booking|ticketing|userissue)\/api\/v1\/(.*)$/;
const LATENCY_MS = 120;

/** Every call no route answered — the coverage meter, also readable as `window.__gobcbSandbox.unsupported`. */
export const unsupportedCalls: string[] = [];
const noteUnsupported = (call: string) => {
  unsupportedCalls.push(call);
  console.warn('[GOBCB sandbox] unsupported', call);
};

/** The last calls the sandbox answered with their status — `window.__gobcbSandbox.log`, for reviewing what a page asked for. */
export const requestLog: { method: string; url: string; status: number }[] = [];
const noteAnswered = (req: HttpRequest<any>, status: number): void => {
  requestLog.push({ method: req.method, url: req.urlWithParams, status });
  if (requestLog.length > 500) requestLog.splice(0, requestLog.length - 500);
};

function errorResponse(req: HttpRequest<any>, status: number, title: string, extra: Record<string, any> = {}): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, url: req.urlWithParams, error: { title, message: title, responseMessage: title, ...extra } }));
}

/** The route for a method and path, with its parameters filled in. */
export function matchRoute(service: Service, method: Method, path: string): { route: Route; params: Record<string, string> } | null {
  for (const route of routes) {
    if (route.service !== service || route.method !== method) continue;
    const values = path.match(route.regex);
    if (!values) continue;
    const params: Record<string, string> = {};
    route.keys.forEach((key, i) => (params[key] = decodeURIComponent(values[i + 1])));
    return { route, params };
  }
  return null;
}

function buildContext(
  route: Route,
  service: Service,
  path: string,
  params: Record<string, string>,
  query: URLSearchParams,
  body: any,
  files: Record<string, File>,
  roles: string[],
  account: Ctx['account'],
): Ctx {
  const ctx: Ctx = {
    method: route.method,
    service,
    path,
    params,
    query,
    body,
    files,
    roles,
    account,
    is: role => roles.includes(role),
    allow: (...allowed) => {
      if (!allowed.some(role => roles.includes(role))) throw new HttpError(403, 'Forbidden.');
    },
    q: (name, fallback = '') => query.get(name) ?? fallback,
    n: (name, fallback = 0) => {
      const raw = query.get(name);
      if (raw === null || raw === '') return fallback;
      const value = Number(raw);
      return Number.isFinite(value) ? value : fallback;
    },
    p: name => Number(params[name]),
    file: name => ctx.files[name],
  };
  return ctx;
}

async function multipart(req: HttpRequest<any>): Promise<{ body: any; files: Record<string, File> }> {
  const body: any = {};
  const files: Record<string, File> = {};
  const entries: [string, FormDataEntryValue][] = [];
  req.body.forEach((value: FormDataEntryValue, key: string) => entries.push([key, value]));
  for (const [rawKey, value] of entries) {
    const key = rawKey.endsWith('[]') ? rawKey.slice(0, -2) : rawKey;
    if (typeof value === 'string') {
      body[key] = body[key] === undefined ? value : Array.isArray(body[key]) ? [...body[key], value] : [body[key], value];
    } else if (value instanceof File && value.size > 0) {
      files[key] = value;
    }
  }
  return { body, files };
}

function respond(req: HttpRequest<any>, result: unknown): HttpEvent<any> {
  if (result instanceof HttpResponse) return result;
  let body: any = result;
  // Download endpoints ask for blobs: make sure they always get one.
  if (req.responseType === 'blob' && !(body instanceof Blob)) {
    body = new Blob([typeof body === 'string' ? body : JSON.stringify(body ?? null)], { type: 'application/json' });
  }
  return new HttpResponse({ status: 200, body, url: req.urlWithParams });
}

/**
 * Answer a request from the sandbox, or return null when the request is not an API call
 * (static assets go to the dev server as usual).
 */
export function dispatch(req: HttpRequest<any>): Observable<HttpEvent<any>> | null {
  const url = new URL(req.urlWithParams, location.origin);
  const match = url.origin === location.origin ? url.pathname.match(SERVICE_PREFIX) : null;
  if (!match) {
    if (url.origin === location.origin) return null;
    noteUnsupported(`${req.method} ${url.href}  (external request blocked)`);
    noteAnswered(req, 501);
    return errorResponse(req, 501, 'The sandbox never calls external services.');
  }

  const service = match[1] as Service;
  const path = `/${match[2]}`;
  // A call made without its context (an id that never arrived) is not a missing route: answer as a real API would.
  if (/(^|\/)(NaN|undefined|null)(\/|$)/.test(path)) {
    noteAnswered(req, 404);
    return errorResponse(req, 404, 'Not found.');
  }
  const found = matchRoute(service, req.method as Method, path);
  if (!found) {
    noteUnsupported(`${req.method} ${url.pathname}${url.search}`);
    noteAnswered(req, 501);
    return errorResponse(req, 501, 'Sandbox endpoint not implemented.');
  }

  const account = currentAccount();
  if (!account) {
    noteAnswered(req, 401);
    return errorResponse(req, 401, 'Unauthorized.');
  }
  const roles = currentRoles();
  if (!found.route.roles.some(role => roles.includes(role))) {
    noteUnsupported(`${req.method} ${url.pathname}${url.search}  (403 for roles: ${roles.join(',') || 'none'})`);
    noteAnswered(req, 403);
    return errorResponse(req, 403, 'Forbidden.');
  }

  const ctx = buildContext(
    found.route,
    service,
    path,
    found.params,
    url.searchParams,
    null,
    {},
    roles,
    { name: account.name, phone: account.phone },
  );

  const run = async (): Promise<HttpEvent<any>> => {
    if (req.body instanceof FormData) Object.assign(ctx, await multipart(req));
    else Object.assign(ctx, { body: req.body });
    return respond(req, await found.route.handler(ctx));
  };

  return of(null).pipe(
    switchMap(run),
    tap(() => noteAnswered(req, 200)),
    catchError((error: unknown) => {
      const status = error instanceof HttpError ? error.status : 500;
      noteAnswered(req, status);
      if (error instanceof HttpError) return errorResponse(req, error.status, error.message, error.extra);
      console.error('[GOBCB sandbox] handler failed:', found.route.label, error);
      return errorResponse(req, 500, `Sandbox handler failed: ${(error as Error)?.message ?? error}`);
    }),
    delay(LATENCY_MS),
  );
}

/**
 * Call an endpoint directly, without HTTP — used by the self-check script
 * (sandbox-tools/selfcheck.mjs) to exercise routes and seeds in Node.
 * Example: await invoke('GET', '/admin/api/v1/venues?pageOffset=0&pageSize=10').
 */
export async function invoke(method: Method, url: string, init: { body?: any; files?: Record<string, File>; roles?: string[] } = {}): Promise<unknown> {
  const match = url.replace(/^\//, '').match(/^(admin|booking|ticketing|userissue)\/api\/v1\/([^?]*)\??(.*)$/);
  if (!match) throw new HttpError(501, `Not a sandbox API URL: ${url}`);
  const [, service, path, search] = match;
  const found = matchRoute(service as Service, method, `/${path}`);
  if (!found) throw new HttpError(501, `Sandbox endpoint not implemented: ${method} ${url}`);
  const roles = init.roles ?? ['admin'];
  if (!found.route.roles.some(role => roles.includes(role))) throw new HttpError(403, 'Forbidden.');
  const ctx = buildContext(found.route, service as Service, `/${path}`, found.params, new URLSearchParams(search), init.body ?? null, init.files ?? {}, roles, { name: 'Self check', phone: '' });
  return found.route.handler(ctx);
}

// ---- helpers for handlers ---------------------------------------------------

export const table = (name: string) => db.table(name);

export async function fileText(name: string, ctx: Ctx): Promise<string> {
  const file = ctx.file(name);
  return file ? file.text() : '';
}

/** Uploaded image/PDF as a data URL, so previews work without storage. */
export async function fileDataUrl(name: string, ctx: Ctx): Promise<string> {
  const file = ctx.file(name);
  if (!file) return '';
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function fileBytes(name: string, ctx: Ctx): Promise<Uint8Array | null> {
  const file = ctx.file(name);
  return file ? new Uint8Array(await file.arrayBuffer()) : null;
}

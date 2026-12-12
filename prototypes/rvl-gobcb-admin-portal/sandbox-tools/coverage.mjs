// GOBCB sandbox — coverage tool.
// SANDBOX-ONLY tool. Compares every API call the portal can make (a static scan of its
// services and components) with the routes the sandbox registers. A call without a route
// is what the portal reports as "Sandbox endpoint not implemented." — so this finds them
// without having to click through every screen.
//
//   node sandbox-tools/coverage.mjs            # calls without a route, and calls it could not resolve
//   node sandbox-tools/coverage.mjs -v         # also every matched call and the routes nothing calls
//
// It reads URL templates only: a call whose URL is built in code is listed as "unresolved"
// and has to be checked by hand (or by walking the page).
import { createRequire } from 'node:module';
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const appDir = join(root, 'src', 'app');
const sandboxDir = join(appDir, 'sandbox');
const verbose = process.argv.includes('-v');

// ---- 1. the route table ------------------------------------------------------

const outDir = mkdtempSync(join(tmpdir(), 'gobcb-coverage-'));
const outFile = join(outDir, 'routes.cjs');
const entry = join(outDir, 'entry.ts');
writeFileSync(
  entry,
  `import { registerAllRoutes } from ${JSON.stringify(join(sandboxDir, 'handlers', 'index'))};\n` +
    `import { matchRoute, registeredRoutes } from ${JSON.stringify(join(sandboxDir, 'router'))};\n` +
    'registerAllRoutes();\nexport { matchRoute, registeredRoutes };\n',
);
await build({ entryPoints: [entry], outfile: outFile, bundle: true, platform: 'node', format: 'cjs', target: 'node18', logLevel: 'error' });
const { matchRoute, registeredRoutes } = createRequire(import.meta.url)(outFile);
const routes = registeredRoutes();
const usedBy = new Map(routes.map(route => [route.label, []]));

// ---- 2. read the portal's source --------------------------------------------

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (resolve(full) !== resolve(sandboxDir)) walk(full, out);
    } else if (name.endsWith('.ts') && !name.endsWith('.spec.ts')) {
      out.push(full);
    }
  }
  return out;
}

const BRACKETS = { '(': ')', '[': ']', '{': '}', '<': '>' };

/** Index of the bracket closing the one at text[i]; strings, templates and comments are skipped. */
function closeOf(text, i) {
  const stack = [BRACKETS[text[i]]];
  for (let j = i + 1; j < text.length && stack.length; j++) {
    const c = text[j];
    if (c === '/' && text[j + 1] === '/') {
      j = text.indexOf('\n', j);
      if (j < 0) return -1;
    } else if (c === '/' && text[j + 1] === '*') {
      j = text.indexOf('*/', j + 2);
      if (j < 0) return -1;
      j += 1;
    } else if (c === '"' || c === "'" || c === '`') {
      j = closeString(text, j);
    } else if (c in BRACKETS) {
      stack.push(BRACKETS[c]);
    } else if (c === stack[stack.length - 1]) {
      stack.pop();
      if (!stack.length) return j;
    }
  }
  return -1;
}

/** Index of the quote closing the string that starts at text[i]. */
function closeString(text, i) {
  const quote = text[i];
  for (let k = i + 1; k < text.length; k++) {
    if (text[k] === '\\') k += 1;
    else if (quote === '`' && text[k] === '$' && text[k + 1] === '{') k = closeOf(text, k + 1);
    else if (text[k] === quote) return k;
  }
  return text.length - 1;
}

/** The arguments of a call whose "(" is at text[i], split at the top-level commas. */
function argumentsOf(text, i) {
  const end = closeOf(text, i);
  if (end < 0) return [];
  const args = [];
  let start = i + 1;
  let depth = 0;
  for (let j = i + 1; j < end; j++) {
    const c = text[j];
    if (c === '"' || c === "'" || c === '`') {
      j = closeString(text, j);
    } else if (c in BRACKETS && c !== '<') {
      depth += 1;
    } else if (c === ')' || c === ']' || c === '}') {
      depth -= 1;
    } else if (c === ',' && depth === 0) {
      args.push(text.slice(start, j).trim());
      start = j + 1;
    }
  }
  const last = text.slice(start, end).trim();
  if (last) args.push(last);
  return args;
}

/** A template literal (with its backticks) as alternating text / expression parts. */
function templateParts(literal) {
  const parts = [];
  let buffer = '';
  for (let k = 1; k < literal.length - 1; k++) {
    const c = literal[k];
    if (c === '\\') {
      buffer += literal[k] + literal[k + 1];
      k += 1;
    } else if (c === '$' && literal[k + 1] === '{') {
      const end = closeOf(literal, k + 1);
      if (buffer) parts.push({ kind: 'text', value: buffer });
      buffer = '';
      parts.push({ kind: 'expr', value: literal.slice(k + 2, end).trim() });
      k = end;
    } else {
      buffer += c;
    }
  }
  if (buffer) parts.push({ kind: 'text', value: buffer });
  return parts;
}

const CONFIG_DEFAULTS = {
  getEndpointFor: '/admin/api/v1',
  getEndpointWithoutPrefix: '/admin',
  getUserIssueEndpoint: '/userissue/api/v1',
  getUserIssueEndpointWithoutPrefix: '/userissue',
};

/** Properties of one file that hold an API base URL: name → path below the origin. */
function baseUrls(text) {
  const bases = new Map();
  const config = /\b(?:this\.)?(\w+)\s*(?::\s*[\w.<>\[\]|\s]+)?=\s*(?:this\.)?applicationConfigService\.(\w+)\(\s*(?:'([^']*)'|"([^"]*)")?\s*\)/g;
  for (const [, name, method, single, double] of text.matchAll(config)) {
    if (method in CONFIG_DEFAULTS) bases.set(name, single ?? double ?? CONFIG_DEFAULTS[method]);
  }
  const environment = /\b(?:this\.)?(\w+)\s*(?::\s*[\w.<>\[\]|\s]+)?=\s*environment\.services\.(\w+)/g;
  for (const [, name, service] of text.matchAll(environment)) bases.set(name, `/${service}`);
  return bases;
}

const ANY_SERVICE = /^\/(?:admin|booking|ticketing|userissue)\/api\/v1(?:\/|$)/;

/** Index of the next top-level ";", ")" or "}" (whichever ends the statement), ignoring strings and nested brackets. */
function statementEnd(text, from) {
  return nextAtTop(text, from, ';');
}

/** Index of the next top-level occurrence of one of chars; a bracket closing at depth 0 counts as ";". */
function nextAtTop(text, from, chars) {
  let depth = 0;
  for (let j = from; j < text.length; j++) {
    const c = text[j];
    if (c === '"' || c === "'" || c === '`') j = closeString(text, j);
    else if (c === '(' || c === '[' || c === '{') depth += 1;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return j;
      depth -= 1;
    } else if (depth === 0 && chars.includes(c)) return j;
  }
  return -1;
}

/** Join literal pieces the way JavaScript would: two template literals become one. */
function concat(literals) {
  if (literals.length === 1) return literals[0];
  const inner = literals.map(literal => (literal.startsWith('`') ? literal.slice(1, -1) : literal.slice(1, -1).replace(/\\(['"`\\$])/g, '$1')));
  return `\`${inner.join('')}\``;
}

/**
 * Literals the URL argument can evaluate to: itself, both arms of a ternary, or the
 * local variable it is assigned from above the call ("const url = …; url += …",
 * "let url; if (…) url = …; else url = …").
 */
function literalCandidates(arg, text, at) {
  if (/^['"`]/.test(arg)) return [arg];
  const then = nextAtTop(arg, 0, '?');
  if (then >= 0) {
    const other = nextAtTop(arg, then + 1, ':');
    if (other > then) return [
      ...literalCandidates(arg.slice(then + 1, other).trim(), text, at),
      ...literalCandidates(arg.slice(other + 1).trim(), text, at),
    ];
  }
  const name = arg.replace(/^this\./, '');
  if (!/^[$A-Z_][\w$]*$/i.test(name)) return [];
  const declaration = [...text.slice(0, at).matchAll(new RegExp(`(?:const|let|var)\\s+${name}\\b`, 'g'))].pop();
  if (!declaration) return [];
  const assignments = new RegExp(`(?<![\\w$.])${name}\\s*(\\+?=)(?!=)\\s*`, 'g');
  let soFar = [];
  // Start at the declaration so that "const url = …" is the first assignment.
  let from = declaration.index;
  for (let next = assignments.exec(text.slice(0, at)); next; next = assignments.exec(text.slice(0, at))) {
    if (next.index < from) continue;
    const end = statementEnd(text, next.index + next[0].length);
    if (end < 0) return [];
    const options = literalCandidates(text.slice(next.index + next[0].length, end).trim(), text, at);
    soFar = next[1] === '+=' && soFar.length ? soFar.flatMap(literal => options.map(option => concat([literal, option]))) : options;
    from = end;
  }
  return soFar;
}

/** The URL argument of a call as { path, params }, or null when it is not a literal. */
function resolveUrl(literal, bases) {
  const parts = literal.startsWith('`')
    ? templateParts(literal)
    : literal.startsWith("'") || literal.startsWith('"')
      ? [{ kind: 'text', value: literal.slice(1, -1) }]
      : null;
  if (!parts) return null;

  let path = '';
  const params = [];
  let inQuery = false;
  let serviceBase = '';
  for (const part of parts) {
    if (inQuery) continue;
    if (part.kind === 'text') {
      const cut = part.value.indexOf('?');
      if (cut >= 0) {
        path += part.value.slice(0, cut);
        inQuery = true;
      } else {
        path += part.value;
      }
      continue;
    }
    const bare = part.value.replace(/^this\./, '');
    const config = bare.match(/^applicationConfigService\.(\w+)\(\s*(?:'([^']*)'|"([^"]*)")?\s*\)$/);
    const service = bare.match(/^environment\.services\.(\w+)$/);
    const base = bases.has(bare)
      ? bases.get(bare)
      : config && config[1] in CONFIG_DEFAULTS
        ? config[2] ?? config[3] ?? CONFIG_DEFAULTS[config[1]]
        : service
          ? `/${service[1]}`
          : null;
    if (base !== null) {
      // A service host is empty in the sandbox: "/booking/api/v1" then has to come from the template itself.
      if (base.startsWith('/') && !base.includes('/api')) serviceBase = base;
      else path += base;
    } else if (/\?\s*['"`]\?/.test(part.value)) {
      // "queryString ? '?' + queryString : ''" — a conditional query string.
      inQuery = true;
    } else {
      params.push(part.value);
      path += `:p${params.length}`;
    }
  }
  if (serviceBase && !ANY_SERVICE.test(path)) path = serviceBase + path;
  return { path, params };
}

const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
const SERVICE_PREFIX = /^\/(admin|booking|ticketing|userissue)\/api\/v1\/(.*)$/;

/** Which route answers a path template; every :pN is tried as a number and as a word. */
function matchTemplate(method, template) {
  const head = template.path.match(SERVICE_PREFIX);
  if (!head) return { error: 'not below /<service>/api/v1/', labels: [] };
  const path = `/${head[2]}`;
  const count = (path.match(/:p\d+/g) ?? []).length;
  const labels = new Set();
  let numericOnly = false;
  for (let mask = 0; mask < 1 << count; mask++) {
    // bit set → word, clear → number
    let bit = 0;
    const concrete = path.replace(/:p\d+/g, () => (mask >> bit++ & 1 ? 'word' : '1'));
    for (const verb of method === 'request' ? METHODS : [method]) {
      const found = matchRoute(head[1], verb, concrete);
      if (found) {
        labels.add(found.route.label);
        if (/^1/.test(concrete.replace(`${path.split('/:')[0]}`, ''))) numericOnly = true;
      }
    }
  }
  return { labels: [...labels], numericOnly };
}

// ---- 3. scan ------------------------------------------------------------------

const calls = [];
for (const file of walk(appDir)) {
  const text = readFileSync(file, 'utf8');
  const bases = baseUrls(text);
  for (const match of text.matchAll(/\b([A-Za-z_$][\w$]*)\s*\.\s*(get|post|put|delete|patch|request)\b/g)) {
    if (!/http/i.test(match[1])) continue;
    let i = match.index + match[0].length;
    if (text[i] === '<') {
      i = closeOf(text, i) + 1;
      if (i <= 0) continue;
    }
    while (/\s/.test(text[i])) i += 1;
    if (text[i] !== '(') continue;
    const [url] = argumentsOf(text, i);
    const where = `${relative(root, file).replace(/\\/g, '/')}:${text.slice(0, match.index).split('\n').length}`;
    const literals = url ? literalCandidates(url, text, match.index) : [];
    if (!literals.length) {
      calls.push({ where, method: match[2].toUpperCase(), literal: url ?? '', template: null });
      continue;
    }
    for (const literal of literals) calls.push({ where, method: match[2].toUpperCase(), literal, template: resolveUrl(literal, bases) });
  }
}

// ---- 4. report ----------------------------------------------------------------

// Calls to another origin are never intercepted. The ones listed here are known and deliberate;
// any other external URL is reported.
const KNOWN_EXTERNAL = [
  {
    host: 'download.admin.dev.ticket-bangla.com',
    why: 'dashboard.component download() — its button is commented out in the real template, and the call is broken there (SANDBOX-README, "Found in the real portal")',
  },
];

const unresolved = [];
const unmatched = [];
const external = [];
const warnings = [];
const matched = [];
for (const call of calls) {
  if (!call.template) {
    unresolved.push(call);
    continue;
  }
  const host = call.template.path.match(/^https?:\/\/([^/]+)\//);
  if (host) {
    (KNOWN_EXTERNAL.some(known => known.host === host[1]) ? external : unmatched).push({ ...call, why: 'external URL' });
    continue;
  }
  const result = matchTemplate(call.method, call.template);
  if (result.error) {
    unmatched.push({ ...call, why: result.error });
  } else if (!result.labels.length) {
    unmatched.push({ ...call, why: 'no route' });
  } else {
    for (const label of result.labels) usedBy.get(label).push(call.where);
    (result.numericOnly ? warnings : matched).push({ ...call, labels: result.labels });
  }
}

const show = call =>
  `  ${call.method.padEnd(6)} ${call.template?.path ?? call.literal}\n         ${call.where}` +
  (call.template?.params.length ? `\n         params: ${call.template.params.join(' | ')}` : '');
const list = (title, items, format = show) => {
  console.log(`\n${title} (${items.length})`);
  items.forEach(item => console.log(format(item)));
};

console.log(`${routes.length} sandbox routes, ${calls.length} API calls in the portal.`);
list('UNMATCHED — the portal will show "Sandbox endpoint not implemented."', unresolved.concat(unmatched));
list('External URLs, known and not intercepted', external, call => `${show(call)}\n         ${KNOWN_EXTERNAL.find(known => call.template.path.includes(known.host))?.why ?? ''}`);
list('Warnings — match only when the path parameter is a number', warnings, call => `${show(call)}\n         route: ${call.labels.join(', ')}`);
if (verbose) {
  list('Matched', matched, call => `${show(call)}\n         route: ${call.labels.join(', ')}`);
  const unused = routes.filter(route => !usedBy.get(route.label).length);
  list('Routes nothing in the portal calls', unused, route => `  ${route.label}`);
}
console.log(`\n${matched.length + warnings.length} matched, ${unmatched.length} unmatched, ${unresolved.length} unresolved, ${external.length} external.`);
if (unmatched.length || unresolved.length) process.exitCode = 1;

import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const PROJECT = 'merokhata-e8429';
const CLIENT_ID = '563584335869-fgrhgmd47bqnekij5i8b5pr03ho849e6.apps.googleusercontent.com';
const CLIENT_SECRET = 'j9iVZfS8kkCEFUPaAeJV0sAi';
const NOW = '2026-12-01T00:00:00Z';
const U1 = 'u1';
const U2 = 'u2';
const U3 = 'u3';
const U4 = 'u4';
const OWNER = { uid: U1, token: { email: 'a@x.com' } };
const MEMBER = { uid: U2, token: { email: 'b@x.com' } };
const INVITED = { uid: U3, token: { email: 'c@x.com' } };
const STRANGER = { uid: U4, token: { email: 'd@x.com' } };
const USERS = '/databases/(default)/documents/users';
const WORKSPACES = '/databases/(default)/documents/workspaces';
const W1_PATH = `${WORKSPACES}/w1`;
const W2_PATH = `${WORKSPACES}/w2`;
const E1_PATH = `${W1_PATH}/entries/e1`;
const D1_PATH = `${W1_PATH}/days/2026-11-20`;
const M1_PATH = `${W1_PATH}/months/2026-11`;

type Doc = Record<string, unknown>;
type Auth = { uid: string; token: { email: string } };
type Method = 'get' | 'create' | 'update' | 'delete';

interface TestRequest {
  method: Method;
  path: string;
  time: string;
  auth?: Auth;
  resource?: { data: Doc };
}

interface TestCase {
  expectation: 'ALLOW' | 'DENY';
  request: TestRequest;
  resource?: { data: Doc };
  functionMocks?: { function: string; args: { anyValue: Record<string, never> }[]; result: { value: { data: Doc } } }[];
}

interface RuleCase {
  name: string;
  tc: TestCase;
}

interface Issue {
  severity: string;
  description: string;
  sourcePosition?: { line?: number; column?: number };
}

interface TestResult {
  state: string;
  errorPosition?: { line?: number; column?: number };
  debugMessages?: string[];
  visitedExpressions?: { sourcePosition?: { line?: number }; value?: unknown }[];
}

interface TestResponse {
  issues?: Issue[];
  testResults?: TestResult[];
  error?: { message?: string };
}

function member(uid: string, role: string): Doc {
  return { displayName: uid.toUpperCase(), role, joinedAt: NOW };
}

function workspace(memberUids: string[] = [U1, U2], invited: string[] = ['c@x.com'], owner = U1, name = 'Home'): Doc {
  const members: Doc = {};
  memberUids.forEach(uid => {
    members[uid] = member(uid, uid === owner ? 'owner' : 'member');
  });
  return {
    name,
    emoji: '🏠',
    currency: 'NPR',
    ownerId: owner,
    members,
    memberUids: [...memberUids],
    invitedEmails: [...invited],
    stats: { income: 0, expense: 0, balance: 0, entries: 0 },
    createdAt: NOW,
  };
}

function newWorkspace(owner = U1, memberUids: string[] = [owner], invited: string[] = [], withMembers = true): Doc {
  return {
    name: 'Shop',
    emoji: '🛒',
    currency: 'NPR',
    ownerId: owner,
    ...(withMembers ? { members: Object.fromEntries(memberUids.map(uid => [uid, member(uid, uid === owner ? 'owner' : 'member')])) } : {}),
    memberUids: [...memberUids],
    invitedEmails: [...invited],
    stats: { income: 0, expense: 0, balance: 0, entries: 0 },
    createdAt: NOW,
  };
}

function entry(uid = U2, overrides: Doc = {}): Doc {
  return { type: 'expense', amount: 500, category: 'food', note: '', date: NOW, createdBy: uid, createdAt: NOW, updatedAt: NOW, ...overrides };
}

const day: Doc = { income: 0, expense: 500, entries: 1, categories: { Food: 500 } };
const month: Doc = { income: 1200, expense: 500, entries: 2, categories: { Food: 500 } };

function withMember(ws: Doc, uid: string): Doc {
  return {
    ...ws,
    members: { ...(ws.members as Doc), [uid]: member(uid, 'member') },
    memberUids: [...(ws.memberUids as string[]), uid],
  };
}

function withoutMember(ws: Doc, uid: string): Doc {
  const members = { ...(ws.members as Doc) };
  delete members[uid];
  return { ...ws, members, memberUids: (ws.memberUids as string[]).filter(value => value !== uid) };
}

function test(
  expectation: TestCase['expectation'],
  name: string,
  method: Method,
  path: string,
  auth: Auth | null,
  options: { incoming?: Doc; existing?: Doc; get?: Doc } = {},
): RuleCase {
  const request: TestRequest = { method, path, time: NOW };
  if (auth) {
    request.auth = auth;
  }
  if (options.incoming) {
    request.resource = { data: options.incoming };
  }
  const tc: TestCase = { expectation, request };
  if (options.existing) {
    tc.resource = { data: options.existing };
  }
  if (options.get) {
    tc.functionMocks = [{ function: 'get', args: [{ anyValue: {} }], result: { value: { data: options.get } } }];
  }
  return { name, tc };
}

function buildCases(): RuleCase[] {
  const W1 = workspace();
  const W2 = workspace([U1, U2], ['c@x.com', 'e@x.com']);
  const W3 = workspace([U1, U2, U3], ['c@x.com', 'e@x.com']);
  const E1 = entry(U1);
  const getW1 = { get: W1 };
  return [
    test('ALLOW', 'user reads own profile', 'get', `${USERS}/${U1}`, OWNER),
    test('DENY', 'user reads other profile', 'get', `${USERS}/${U1}`, MEMBER),
    test('DENY', 'anon reads profile', 'get', `${USERS}/${U1}`, null),
    test('ALLOW', 'create own profile', 'create', `${USERS}/${U1}`, OWNER, { incoming: { displayName: 'A', email: 'a@x.com' } }),
    test('DENY', 'create other profile', 'create', `${USERS}/${U2}`, OWNER, { incoming: { displayName: 'A' } }),

    test('ALLOW', 'member gets workspace', 'get', W1_PATH, MEMBER, { existing: W1 }),
    test('ALLOW', 'invited gets workspace', 'get', W1_PATH, INVITED, { existing: W1 }),
    test('DENY', 'stranger gets workspace', 'get', W1_PATH, STRANGER, { existing: W1 }),

    test('ALLOW', 'create valid workspace', 'create', W2_PATH, OWNER, { incoming: newWorkspace() }),
    test('DENY', 'create workspace owned by other', 'create', W2_PATH, OWNER, { incoming: newWorkspace(U2) }),
    test('DENY', 'create workspace with extra member', 'create', W2_PATH, OWNER, { incoming: newWorkspace(U1, [U1, U2]) }),
    test('DENY', 'create workspace without members', 'create', W2_PATH, OWNER, { incoming: newWorkspace(U1, [U1], [], false) }),
    test('DENY', 'create workspace with invitee', 'create', W2_PATH, OWNER, { incoming: newWorkspace(U1, [U1], ['z@x.com']) }),

    test('ALLOW', 'member creates entry', 'create', E1_PATH, MEMBER, { incoming: entry(), ...getW1 }),
    test('ALLOW', 'owner creates income entry', 'create', E1_PATH, OWNER, { incoming: entry(U1, { type: 'income', amount: 1200.5, note: '  ' }), ...getW1 }),
    test('DENY', 'stranger creates entry', 'create', E1_PATH, STRANGER, { incoming: entry(U4), ...getW1 }),
    test('DENY', 'invited non-member creates entry', 'create', E1_PATH, INVITED, { incoming: entry(U3), ...getW1 }),
    test('DENY', 'entry amount zero', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { amount: 0 }), ...getW1 }),
    test('DENY', 'entry amount string', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { amount: '500' }), ...getW1 }),
    test('DENY', 'entry amount negative', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { amount: -5 }), ...getW1 }),
    test('DENY', 'entry bad type', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { type: 'transfer' }), ...getW1 }),
    test('DENY', 'entry note not string', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { note: 1 }), ...getW1 }),
    test('DENY', 'entry date not timestamp', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { date: '2026-01-01' }), ...getW1 }),
    test('DENY', 'entry createdBy someone else', 'create', E1_PATH, MEMBER, { incoming: entry(U2, { createdBy: U1 }), ...getW1 }),
    test('ALLOW', 'member updates entry created by other', 'update', E1_PATH, MEMBER, { incoming: { ...E1, amount: 900, note: 'lunch' }, existing: E1, ...getW1 }),
    test('DENY', 'member changes entry createdBy', 'update', E1_PATH, MEMBER, { incoming: { ...E1, createdBy: U2 }, existing: E1, ...getW1 }),
    test('DENY', 'stranger updates entry', 'update', E1_PATH, STRANGER, { incoming: { ...E1, amount: 1 }, existing: E1, ...getW1 }),
    test('ALLOW', 'member deletes entry', 'delete', E1_PATH, MEMBER, { existing: E1, ...getW1 }),
    test('DENY', 'stranger deletes entry', 'delete', E1_PATH, STRANGER, { existing: E1, ...getW1 }),
    test('ALLOW', 'member reads entry', 'get', E1_PATH, MEMBER, { existing: E1, ...getW1 }),
    test('DENY', 'invited non-member reads entry', 'get', E1_PATH, INVITED, { existing: E1, ...getW1 }),

    test('ALLOW', 'owner updates stats', 'update', W1_PATH, OWNER, { incoming: { ...W1, stats: { income: 500, expense: 0, balance: 500, entries: 1 } }, existing: W1 }),
    test('ALLOW', 'member updates stats', 'update', W1_PATH, MEMBER, { incoming: { ...W1, stats: { income: 500, expense: 0, balance: 500, entries: 1 } }, existing: W1 }),
    test('ALLOW', 'member renames', 'update', W1_PATH, MEMBER, { incoming: { ...W1, name: 'Home 2' }, existing: W1 }),
    test('DENY', 'member turns name into number', 'update', W1_PATH, MEMBER, { incoming: { ...W1, name: 1 }, existing: W1 }),
    test('DENY', 'member changes owner', 'update', W1_PATH, MEMBER, { incoming: { ...W1, ownerId: U2 }, existing: W1 }),
    test('DENY', 'member invites', 'update', W1_PATH, MEMBER, { incoming: { ...W1, invitedEmails: ['c@x.com', 'e@x.com'] }, existing: W1 }),
    test('ALLOW', 'owner invites', 'update', W1_PATH, OWNER, { incoming: { ...W1, invitedEmails: ['c@x.com', 'e@x.com'] }, existing: W1 }),
    test('ALLOW', 'owner removes invite', 'update', W1_PATH, OWNER, { incoming: { ...W1, invitedEmails: [] }, existing: W1 }),
    test('DENY', 'member adds member', 'update', W1_PATH, MEMBER, { incoming: withMember(W1, U4), existing: W1 }),
    test('ALLOW', 'owner removes member', 'update', W1_PATH, OWNER, { incoming: withoutMember(W1, U2), existing: W1 }),
    test('DENY', 'member removes owner', 'update', W1_PATH, MEMBER, { incoming: withoutMember(W1, U1), existing: W1 }),
    test('ALLOW', 'member leaves', 'update', W1_PATH, MEMBER, { incoming: withoutMember(W1, U2), existing: W1 }),
    test('DENY', 'owner leaves', 'update', W1_PATH, OWNER, { incoming: withoutMember(W1, U1), existing: W1 }),
    test('DENY', 'members and memberUids mismatch', 'update', W1_PATH, OWNER, { incoming: { ...W1, memberUids: [U1] }, existing: W1 }),
    test('ALLOW', 'invited joins', 'update', W1_PATH, INVITED, { incoming: { ...withMember(W1, U3), invitedEmails: [] }, existing: W1 }),
    test('ALLOW', 'invited joins keeping email', 'update', W1_PATH, INVITED, { incoming: withMember(W1, U3), existing: W1 }),
    test('DENY', 'invited joins and renames', 'update', W1_PATH, INVITED, { incoming: { ...withMember(W1, U3), name: 'Hijack', invitedEmails: [] }, existing: W1 }),
    test('DENY', 'invited adds someone else', 'update', W1_PATH, INVITED, { incoming: withMember(W1, U4), existing: W1 }),
    test('ALLOW', 'invited removes own invite', 'update', W1_PATH, INVITED, { incoming: { ...W1, invitedEmails: [] }, existing: W1 }),
    test('DENY', 'invited removes someone else invite', 'update', W1_PATH, INVITED, { incoming: { ...W2, invitedEmails: ['c@x.com'] }, existing: W2 }),
    test('DENY', 'invited removes both invites', 'update', W1_PATH, INVITED, { incoming: { ...W2, invitedEmails: [] }, existing: W2 }),
    test('ALLOW', 'member removes own leftover invite', 'update', W1_PATH, INVITED, { incoming: { ...W3, invitedEmails: ['e@x.com'] }, existing: W3 }),
    test('DENY', 'member removes leftover invite of other', 'update', W1_PATH, INVITED, { incoming: { ...W3, invitedEmails: ['c@x.com'] }, existing: W3 }),
    test('DENY', 'member removes both leftover invites', 'update', W1_PATH, INVITED, { incoming: { ...W3, invitedEmails: [] }, existing: W3 }),
    test('DENY', 'stranger joins', 'update', W1_PATH, STRANGER, { incoming: withMember(W1, U4), existing: W1 }),

    test('DENY', 'member deletes workspace', 'delete', W1_PATH, MEMBER, { existing: W1 }),
    test('ALLOW', 'owner deletes workspace', 'delete', W1_PATH, OWNER, { existing: W1 }),
    test('DENY', 'stranger deletes workspace', 'delete', W1_PATH, STRANGER, { existing: W1 }),

    test('ALLOW', 'member reads day totals', 'get', D1_PATH, MEMBER, { existing: day, ...getW1 }),
    test('DENY', 'invited non-member reads month totals', 'get', M1_PATH, INVITED, { existing: month, ...getW1 }),
    test('ALLOW', 'member creates day totals', 'create', D1_PATH, MEMBER, { incoming: day, ...getW1 }),
    test('ALLOW', 'member creates day totals without categories', 'create', D1_PATH, MEMBER, { incoming: { income: 500, entries: 1 }, ...getW1 }),
    test('ALLOW', 'member merges increments into day totals', 'update', D1_PATH, MEMBER, { incoming: { ...day, expense: 900, entries: 2 }, existing: day, ...getW1 }),
    test('ALLOW', 'member creates month totals', 'create', M1_PATH, MEMBER, { incoming: { ...month, version: 2 }, ...getW1 }),
    test('DENY', 'stranger creates day totals', 'create', D1_PATH, STRANGER, { incoming: day, ...getW1 }),
    test('DENY', 'invited non-member creates day totals', 'create', D1_PATH, INVITED, { incoming: day, ...getW1 }),
    test('DENY', 'day totals with a bad key', 'create', `${W1_PATH}/days/20261120`, MEMBER, { incoming: day, ...getW1 }),
    test('DENY', 'day totals with a non-number amount', 'create', D1_PATH, MEMBER, { incoming: { ...day, income: '500' }, ...getW1 }),
    test('DENY', 'day totals with an unknown category', 'create', D1_PATH, MEMBER, { incoming: { ...day, categories: { Crypto: 500 } }, ...getW1 }),
    test('DENY', 'day totals with a non-number category amount', 'create', D1_PATH, MEMBER, { incoming: { ...day, categories: { Food: '500' } }, ...getW1 }),
    test('DENY', 'day totals with an unexpected field', 'create', D1_PATH, MEMBER, { incoming: { ...day, note: 'x' }, ...getW1 }),
    test('DENY', 'day totals with a category stored under a dotted field name', 'create', D1_PATH, MEMBER, { incoming: { income: 0, expense: 500, entries: 1, 'categories.Food': 500 }, ...getW1 }),
    test('DENY', 'month totals with a non-number version', 'create', M1_PATH, MEMBER, { incoming: { ...month, version: '1' }, ...getW1 }),
    test('DENY', 'member deletes day totals', 'delete', D1_PATH, MEMBER, { existing: day, ...getW1 }),
    test('ALLOW', 'owner deletes day totals', 'delete', D1_PATH, OWNER, { existing: day, ...getW1 }),
    test('DENY', 'stranger deletes month totals', 'delete', M1_PATH, STRANGER, { existing: month, ...getW1 }),
  ];
}

async function accessToken(): Promise<string> {
  if (process.env.FIREBASE_ACCESS_TOKEN) {
    return process.env.FIREBASE_ACCESS_TOKEN;
  }
  const configPath = join(homedir(), '.config', 'configstore', 'firebase-tools.json');
  if (!existsSync(configPath)) {
    throw new Error('Firebase CLI is not logged in. Run: bunx firebase-tools login --no-localhost, then bunx firebase-tools login <code>');
  }
  const config = JSON.parse(readFileSync(configPath, 'utf8')) as { tokens?: { refresh_token?: string } };
  const refreshToken = config.tokens?.refresh_token;
  if (!refreshToken) {
    throw new Error('Firebase CLI has no refresh token. Log in again with: bunx firebase-tools login --no-localhost');
  }
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: refreshToken, grant_type: 'refresh_token' }).toString(),
  });
  const body = (await response.json()) as { access_token?: string; error_description?: string };
  if (!body.access_token) {
    throw new Error(`Could not refresh the Firebase CLI access token: ${body.error_description ?? response.status}`);
  }
  return body.access_token;
}

async function main(): Promise<void> {
  const rules = readFileSync(join(process.cwd(), 'firestore.rules'), 'utf8');
  const cases = buildCases();
  const response = await fetch(`https://firebaserules.googleapis.com/v1/projects/${PROJECT}:test`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      'Content-Type': 'application/json',
      'X-Goog-User-Project': PROJECT,
    },
    body: JSON.stringify({ source: { files: [{ name: 'firestore.rules', content: rules }] }, testSuite: { testCases: cases.map(c => c.tc) } }),
  });
  const body = (await response.json()) as TestResponse;
  if (!response.ok) {
    throw new Error(`Rules API ${response.status}: ${body.error?.message ?? 'request failed'}`);
  }
  (body.issues ?? []).forEach(issue => {
    console.log(`${issue.severity} firestore.rules ${issue.sourcePosition?.line}:${issue.sourcePosition?.column} ${issue.description}`);
  });
  const results = body.testResults ?? [];
  let failed = 0;
  results.forEach((result, index) => {
    if (result.state === 'SUCCESS') {
      return;
    }
    failed += 1;
    const position = result.errorPosition ? `${result.errorPosition.line}:${result.errorPosition.column}` : 'none';
    const visited = (result.visitedExpressions ?? []).map(v => `${v.sourcePosition?.line}=${String(v.value)}`).join(' ');
    console.log(`FAIL [${cases[index].tc.expectation}] ${cases[index].name} error=${position} debug=${JSON.stringify(result.debugMessages ?? [])} visited=${visited}`);
  });
  console.log(`${results.length - failed}/${cases.length} Firestore rules tests passed`);
  if (failed > 0 || results.length !== cases.length) {
    process.exit(1);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

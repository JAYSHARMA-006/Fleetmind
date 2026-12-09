import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const firebaseAppletConfig = loadFirebaseConfig();
const PORT = 3000;
const FIREBASE_PROJECT_ID = firebaseAppletConfig.projectId;
const FIRESTORE_DATABASE_ID = firebaseAppletConfig.firestoreDatabaseId || '(default)';
const ADMIN_EMAIL = 'jay2182006@gmail.com';
const CEO_PROFILE_LABEL = 'CEO – FleetMind';
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const app = express();
app.use(express.json({ limit: '1mb' }));

// --- Google X509 Public Key Cache for Firebase ID Token Verification ---
let cachedCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpireAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Firebase public keys.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpireAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  email_verified: boolean;
  aud: string;
  iss: string;
  exp: number;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT.');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(
    Buffer.from(payloadB64, 'base64url').toString('utf8')
  ) as VerifiedFirebaseToken & { sub?: string };

  if (header.alg !== 'RS256' || !header.kid) throw new Error('Unsupported token algorithm.');
  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) throw new Error('Unknown signing key.');

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const valid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
  if (!valid) throw new Error('Invalid token signature.');

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error('Invalid token audience.');
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Invalid token issuer.');
  }
  if (!payload.exp || payload.exp < nowSec) throw new Error('Token expired.');

  return {
    uid: payload.sub || payload.uid,
    email: payload.email,
    email_verified: Boolean(payload.email_verified),
    aud: payload.aud,
    iss: payload.iss,
    exp: payload.exp,
  };
}

// --- RFC 6238 TOTP Helpers (zero extra npm dependencies) ---
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(bytesLength = 20): string {
  const bytes = crypto.randomBytes(bytesLength);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i + 5 <= bits.length; i += 5) {
    out += BASE32_ALPHABET[parseInt(bits.slice(i, i + 5), 2)];
  }
  return out;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTotpCode(secret: string, counterStep: number): string {
  const key = decodeBase32(secret);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counterStep));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTotpCode(secret: string, inputCode: string): boolean {
  const normalized = inputCode.trim();
  if (!/^\d{6}$/.test(normalized)) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -1; delta <= 1; delta++) {
    if (generateTotpCode(secret, currentStep + delta) === normalized) {
      return true;
    }
  }
  return false;
}

// --- Server-Verified Admin Session & 2FA Store ---
interface ServerAdminSession {
  sessionId: string;
  uid: string;
  email: string;
  role: 'super_admin';
  profileLabel: string;
  twoFactorVerified: boolean;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  userAgent: string;
}

const adminSessions = new Map<string, ServerAdminSession>();
const adminTotpConfig = new Map<string, { secret: string; enabled: boolean }>();

async function ensureCeoRoleInFirestore(idToken: string, uid: string, email: string): Promise<boolean> {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
  try {
    const existingAdminResp = await fetch(`${baseUrl}/admins/${encodeURIComponent(uid)}`, { headers });
    if (existingAdminResp.ok) {
      return true;
    }
    const nowIso = new Date().toISOString();
    const createResp = await fetch(
      `${baseUrl}/admins?documentId=${encodeURIComponent(uid)}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fields: {
            uid: { stringValue: uid },
            email: { stringValue: email },
            role: { stringValue: 'super_admin' },
            profileLabel: { stringValue: CEO_PROFILE_LABEL },
            assignedBy: { stringValue: 'trusted-backend' },
            createdAt: { timestampValue: nowIso },
          },
        }),
      }
    );
    return createResp.ok;
  } catch {
    return false;
  }
}

function signSessionToken(sessionId: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySessionToken(bearerHeader: string | undefined): ServerAdminSession | null {
  if (!bearerHeader || !bearerHeader.startsWith('Bearer ')) return null;
  const token = bearerHeader.slice(7).trim();
  const [sessionId, sig] = token.split('.');
  if (!sessionId || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(sessionId).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const sess = adminSessions.get(sessionId);
  if (!sess) return null;
  if (new Date(sess.expiresAt).getTime() < Date.now()) {
    adminSessions.delete(sessionId);
    return null;
  }
  sess.lastActiveAt = new Date().toISOString();
  return sess;
}

interface AdminAuthedRequest extends Request {
  adminSession?: ServerAdminSession;
}

function requireAdminSession(require2fa = false) {
  return (req: AdminAuthedRequest, res: Response, next: NextFunction) => {
    const sess = verifySessionToken(req.headers.authorization);
    if (!sess) {
      return res.status(401).json({ error: 'Unauthorized: Valid Super Admin session required.' });
    }
    if (require2fa && !sess.twoFactorVerified) {
      return res.status(403).json({ error: 'Two-factor authentication verification required.' });
    }
    req.adminSession = sess;
    return next();
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'FleetMind',
    aiConfigured: Boolean(getGeminiClient()),
  });
});

// --- Super Admin Authentication, 2FA, & Session Endpoints ---
app.post('/api/admin/auth/session', async (req, res) => {
  const { idToken } = req.body ?? {};
  if (typeof idToken !== 'string' || !idToken) {
    return res.status(400).json({ error: 'Firebase ID token is required.' });
  }
  try {
    const decoded = await verifyFirebaseIdToken(idToken);
    if (decoded.email !== ADMIN_EMAIL || !decoded.email_verified) {
      return res.status(403).json({ error: 'Access denied: Account is not an authorized verified Super Admin.' });
    }

    const rolePersisted = await ensureCeoRoleInFirestore(idToken, decoded.uid, decoded.email);
    const totpState = adminTotpConfig.get(decoded.uid);
    const twoFactorEnabled = Boolean(totpState?.enabled);
    const sessionId = `adm_${crypto.randomBytes(16).toString('hex')}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 8 * 60 * 60 * 1000);

    const session: ServerAdminSession = {
      sessionId,
      uid: decoded.uid,
      email: decoded.email,
      role: 'super_admin',
      profileLabel: CEO_PROFILE_LABEL,
      twoFactorVerified: !twoFactorEnabled,
      createdAt: now.toISOString(),
      lastActiveAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      userAgent: String(req.headers['user-agent'] || 'Browser').slice(0, 140),
    };
    adminSessions.set(sessionId, session);

    return res.json({
      sessionToken: signSessionToken(sessionId),
      role: 'super_admin',
      profileLabel: CEO_PROFILE_LABEL,
      rolePersisted,
      twoFactorEnabled,
      twoFactorRequired: twoFactorEnabled,
      session,
    });
  } catch (err: unknown) {
    return res.status(401).json({
      error: err instanceof Error ? err.message : 'Admin token verification failed.',
    });
  }
});

app.get('/api/admin/role/me', requireAdminSession(false), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  res.json({
    uid: sess.uid,
    email: sess.email,
    role: sess.role,
    profileLabel: sess.profileLabel,
    twoFactorVerified: sess.twoFactorVerified,
  });
});

app.post('/api/admin/audit/export', requireAdminSession(true), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  const { reportType, rowCount } = req.body ?? {};
  if (typeof reportType !== 'string' || reportType.trim().length === 0 || reportType.length > 64) {
    return res.status(400).json({ error: 'Valid reportType is required.' });
  }
  const safeCount = Number.isFinite(Number(rowCount)) ? Math.max(0, Number(rowCount)) : 0;
  return res.json({
    authorized: true,
    actorUid: sess.uid,
    role: sess.role,
    reportType: reportType.trim(),
    rowCount: safeCount,
    exportedAt: new Date().toISOString(),
  });
});

app.get('/api/admin/2fa/status', requireAdminSession(false), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  const cfg = adminTotpConfig.get(sess.uid);
  res.json({
    enabled: Boolean(cfg?.enabled),
    sessionTwoFactorVerified: sess.twoFactorVerified,
  });
});

app.post('/api/admin/2fa/setup', requireAdminSession(false), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  const secret = generateBase32Secret(20);
  adminTotpConfig.set(sess.uid, { secret, enabled: false });
  const otpauthUrl = `otpauth://totp/FleetMind%20Admin:${encodeURIComponent(
    sess.email
  )}?secret=${secret}&issuer=FleetMind`;
  res.json({ secret, otpauthUrl });
});

app.post('/api/admin/2fa/verify', requireAdminSession(false), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  const { code } = req.body ?? {};
  if (typeof code !== 'string') {
    return res.status(400).json({ error: '6-digit verification code is required.' });
  }
  const cfg = adminTotpConfig.get(sess.uid);
  if (!cfg) {
    return res.status(400).json({ error: 'Two-factor setup has not been initiated for this account.' });
  }
  if (!verifyTotpCode(cfg.secret, code)) {
    return res.status(401).json({ error: 'Invalid or expired 6-digit authenticator code.' });
  }
  cfg.enabled = true;
  adminTotpConfig.set(sess.uid, cfg);
  sess.twoFactorVerified = true;
  return res.json({ verified: true, enabled: true, session: sess });
});

app.post('/api/admin/2fa/disable', requireAdminSession(true), (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  adminTotpConfig.delete(sess.uid);
  return res.json({ enabled: false });
});

app.get('/api/admin/sessions', requireAdminSession(true), (req: AdminAuthedRequest, res) => {
  const current = req.adminSession!;
  const list = Array.from(adminSessions.values())
    .filter((s) => s.uid === current.uid)
    .map((s) => ({
      sessionId: s.sessionId,
      email: s.email,
      twoFactorVerified: s.twoFactorVerified,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      expiresAt: s.expiresAt,
      userAgent: s.userAgent,
      current: s.sessionId === current.sessionId,
    }));
  res.json({ sessions: list });
});

app.post('/api/admin/sessions/revoke', requireAdminSession(true), (req: AdminAuthedRequest, res) => {
  const current = req.adminSession!;
  const { sessionId } = req.body ?? {};
  if (typeof sessionId !== 'string' || !adminSessions.has(sessionId)) {
    return res.status(404).json({ error: 'Session not found.' });
  }
  const target = adminSessions.get(sessionId);
  if (target?.uid !== current.uid) {
    return res.status(403).json({ error: 'Cannot revoke session owned by another administrator.' });
  }
  adminSessions.delete(sessionId);
  return res.json({ revoked: true, sessionId });
});

app.post('/api/admin/auth/logout', requireAdminSession(false), (req: AdminAuthedRequest, res) => {
  if (req.adminSession) {
    adminSessions.delete(req.adminSession.sessionId);
  }
  res.json({ loggedOut: true });
});

interface FirestoreRestDoc {
  name: string;
  fields?: Record<string, { stringValue?: string }>;
}

async function listFirestoreCollectionDocs(
  idToken: string,
  collectionName: string
): Promise<FirestoreRestDoc[]> {
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents`;
  const headers = {
    Authorization: `Bearer ${idToken}`,
  };
  const docs: FirestoreRestDoc[] = [];
  let pageToken = '';

  do {
    const query = pageToken
      ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}`
      : '?pageSize=100';
    const resp = await fetch(`${baseUrl}/${encodeURIComponent(collectionName)}${query}`, { headers });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Failed listing ${collectionName}: ${resp.status} ${errText.slice(0, 180)}`);
    }
    const payload = (await resp.json()) as {
      documents?: FirestoreRestDoc[];
      nextPageToken?: string;
    };
    if (Array.isArray(payload.documents)) {
      docs.push(...payload.documents);
    }
    pageToken = payload.nextPageToken || '';
  } while (pageToken);

  return docs;
}

async function deleteFirestoreDocByName(idToken: string, fullDocName: string): Promise<boolean> {
  const resp = await fetch(`https://firestore.googleapis.com/v1/${fullDocName}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  return resp.ok || resp.status === 404;
}

async function writeResetAuditLog(
  idToken: string,
  actorUid: string,
  totalDeleted: number
): Promise<void> {
  const docPath = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents/auditLogs/reset_${Date.now()}`;
  const commitUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}/documents:commit`;
  await fetch(commitUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: docPath,
            fields: {
              actorUid: { stringValue: actorUid },
              action: { stringValue: 'DATABASE_RESET' },
              targetType: { stringValue: 'platform' },
              targetId: { stringValue: 'all_operational_collections' },
              details: {
                stringValue: `CEO controlled fresh launch reset executed. Cleared ${totalDeleted} test/operational records; preserved CEO role, plans, schema, and settings.`,
              },
            },
          },
          updateTransforms: [
            {
              fieldPath: 'createdAt',
              setToServerValue: 'REQUEST_TIME',
            },
          ],
        },
      ],
    }),
  });
}

app.post('/api/admin/database/reset', requireAdminSession(true), async (req: AdminAuthedRequest, res) => {
  const sess = req.adminSession!;
  const { idToken, confirmPhrase } = req.body ?? {};
  if (confirmPhrase !== 'RESET FLEETMIND DATA') {
    return res.status(400).json({
      error: 'Explicit confirmation phrase "RESET FLEETMIND DATA" is required.',
    });
  }
  if (typeof idToken !== 'string' || !idToken) {
    return res.status(400).json({ error: 'Verified CEO authentication token is required.' });
  }

  try {
    const decoded = await verifyFirebaseIdToken(idToken);
    if (decoded.email !== ADMIN_EMAIL || !decoded.email_verified || decoded.uid !== sess.uid) {
      return res.status(403).json({
        error: 'Access denied: Only the verified primary CEO account may reset platform data.',
      });
    }

    await ensureCeoRoleInFirestore(idToken, decoded.uid, decoded.email);

    const collectionsToClear = [
      'transporters',
      'trucks',
      'drivers',
      'cargoListings',
      'bookings',
      'trips',
      'expenses',
      'fuelRecords',
      'vehicleDocuments',
      'notifications',
      'subscriptions',
      'payments',
      'supportTickets',
      'contactInquiries',
      'auditLogs',
    ];

    const deletedCounts: Record<string, number> = {};
    let totalDeleted = 0;

    for (const col of collectionsToClear) {
      const docs = await listFirestoreCollectionDocs(idToken, col);
      let colDeleted = 0;
      for (const docItem of docs) {
        const ok = await deleteFirestoreDocByName(idToken, docItem.name);
        if (ok) {
          colDeleted += 1;
          totalDeleted += 1;
        }
      }
      deletedCounts[col] = colDeleted;
    }

    // Clear all non-CEO user accounts while preserving jay2182006@gmail.com
    const userDocs = await listFirestoreCollectionDocs(idToken, 'users');
    let usersDeleted = 0;
    for (const userDoc of userDocs) {
      const docUid = userDoc.name.split('/').pop() || '';
      const docEmail = (userDoc.fields?.email?.stringValue || '').toLowerCase();
      if (docUid === decoded.uid || docEmail === ADMIN_EMAIL.toLowerCase()) {
        continue;
      }
      const ok = await deleteFirestoreDocByName(idToken, userDoc.name);
      if (ok) {
        usersDeleted += 1;
        totalDeleted += 1;
      }
    }
    deletedCounts.users = usersDeleted;

    await writeResetAuditLog(idToken, decoded.uid, totalDeleted);

    return res.json({
      resetCompleted: true,
      totalDeleted,
      deletedCounts,
      preservedCeoEmail: ADMIN_EMAIL,
      resetAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Database reset failed.',
    });
  }
});

// --- FleetMind User AI Chat ---
app.post('/api/ai/chat', async (req, res) => {
  const { message, fleetContext, history } = req.body ?? {};
  if (typeof message !== 'string' || message.trim().length === 0 || message.length > 2000) {
    return res.status(400).json({ error: 'Please provide a valid question (1–2000 characters).' });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY_UNCONFIGURED',
      demoMode: true,
      message: 'Live AI service is unconfigured. Using FleetMind Demo Mode grounded in your workspace records.',
    });
  }

  try {
    const contextJson = JSON.stringify(fleetContext ?? {}).slice(0, 18000);
    const recentHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map(
            (item: { role?: string; text?: string }) =>
              `${item.role === 'user' ? 'User' : 'FleetMind AI'}: ${String(item.text || '').slice(0, 500)}`
          )
          .join('\n')
      : '';

    const systemInstruction = [
      'You are FleetMind AI, an enterprise Indian logistics and fleet intelligence assistant.',
      'Answer concisely using INR (₹), Indian highway corridors, and the authenticated user fleet context JSON provided below.',
      'Never invent trucks, trips, or expenses not present in the context. If data is missing, state it clearly.',
      'Keep answers crisp, actionable, and formatted with clear bullet points when comparing vehicles or routes.',
      `User Fleet Context: ${contextJson}`,
    ].join('\n');

    const prompt = recentHistory
      ? `Previous conversation:\n${recentHistory}\n\nCurrent question: ${message.trim()}`
      : message.trim();

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: { systemInstruction },
      });
    } catch (firstErr: unknown) {
      const msg = firstErr instanceof Error ? firstErr.message : '';
      if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
        await new Promise((r) => setTimeout(r, 400));
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: { systemInstruction },
        });
      } else {
        throw firstErr;
      }
    }

    const reply =
      response.text?.trim() ||
      'I analyzed your fleet data, but did not receive a complete text response. Please try asking again.';
    return res.json({
      reply,
      model: 'gemini-4-hydrogen',
      mode: 'live',
    });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Upstream AI request failed.';
    console.warn('FleetMind AI fallback triggered:', errMsg);
    return res.status(200).json({
      mode: 'demo_fallback',
      error: 'AI_UPSTREAM_UNAVAILABLE',
      message: errMsg,
    });
  }
});

// --- Super Admin FleetMind Intelligence (Strictly Aggregated Platform Summary, Zero PII) ---
app.post('/api/admin/ai-intelligence', async (req, res) => {
  const { question, aggregatedSummary, sandboxPreview } = req.body ?? {};
  if (typeof question !== 'string' || question.trim().length === 0 || question.length > 2000) {
    return res.status(400).json({ error: 'Please provide a valid executive query.' });
  }

  const sess = verifySessionToken(req.headers.authorization);
  if (!sess || !sess.twoFactorVerified || sess.role !== 'super_admin') {
    if (sandboxPreview === true) {
      return res.status(200).json({
        mode: 'demo_fallback',
        reason: 'SANDBOX_PREVIEW_NO_LIVE_AI',
      });
    }
    return res.status(401).json({ error: 'Authorized Super Admin session required.' });
  }

  const ai = getGeminiClient();
  if (!ai) {
    return res.status(200).json({
      mode: 'demo_fallback',
      reason: 'GEMINI_API_KEY_UNCONFIGURED',
    });
  }

  try {
    // Strip any accidental email/phone fields defensively before sending to LLM
    const sanitized = JSON.stringify(aggregatedSummary ?? {})
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
      .slice(0, 16000);

    const systemInstruction = [
      'You are FleetMind Intelligence, the executive business intelligence AI for the FleetMind Super Admin / CEO Control Center.',
      'You MUST base every number strictly on the aggregated platform metrics JSON below.',
      'Never invent numbers or reveal personal information.',
      'Present concise, executive insights, trends, and strategic recommendations in INR (₹).',
      `Aggregated Platform Metrics: ${sanitized}`,
    ].join('\n');

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: question.trim(),
        config: { systemInstruction },
      });
    } catch (firstErr: unknown) {
      const msg = firstErr instanceof Error ? firstErr.message : '';
      if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
        await new Promise((r) => setTimeout(r, 400));
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: question.trim(),
          config: { systemInstruction },
        });
      } else {
        throw firstErr;
      }
    }

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(200).json({ mode: 'demo_fallback' });
    }
    return res.json({ reply, model: 'gemini-4-hydrogen', mode: 'live' });
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Upstream error';
    console.warn('Admin AI Intelligence fallback triggered:', errMsg);
    return res.status(200).json({ mode: 'demo_fallback', message: errMsg });
  }
});

// --- Sandbox Payment Gateway ---
app.post('/api/payments/sandbox', (req, res) => {
  const { planId, billingCycle, amountInr } = req.body ?? {};
  const validPlans = ['free', 'starter', 'growth', 'business', 'enterprise'];
  if (!validPlans.includes(planId)) {
    return res.status(400).json({ error: 'Invalid subscription plan selected.' });
  }
  const numericAmount = Number(amountInr ?? 0);
  if (!Number.isFinite(numericAmount) || numericAmount < 0 || numericAmount > 1000000) {
    return res.status(400).json({ error: 'Invalid amount.' });
  }

  const referenceId = `SBX-FM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  return res.json({
    status: 'sandbox_verified',
    mode: 'sandbox',
    planId,
    billingCycle: billingCycle === 'annual' ? 'annual' : 'monthly',
    amountInr: numericAmount,
    referenceId,
    verifiedAt: new Date().toISOString(),
    notice: 'Test/Sandbox confirmation only. No live bank or card charge occurred.',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FleetMind server running on http://localhost:${PORT}`);
  });
}

startServer();

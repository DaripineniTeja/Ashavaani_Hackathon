import 'dotenv/config';
import argon2 from 'argon2';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { authenticator } from 'otplib';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { ZodError } from 'zod';
import { authenticate, createSession, requireRole, sessionCookie } from './auth.js';
import { config } from './config.js';
import { db } from './db.js';
import { adminVisitCancelSchema, adminWorkerStatusSchema, confirmVisitSchema, loginSchema, profileLanguageSchema, registerSchema, resendVerificationSchema, totpSchema } from './schemas.js';
import { extractDemo, nextClarification } from './voice.js';
import { claudeConfigured, extractWithClaude, extractWithOllama, ollamaConfigured, scoreResumeWithOllama } from './extract.js';
import { textFromPdfBase64 } from './resume.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: config.NODE_ENV === 'production' ? undefined : false }));
app.use(cors({ origin: config.APP_ORIGIN, credentials: true, methods: ['GET', 'POST', 'PATCH', 'DELETE'] }));
app.use(express.json({ limit: '512kb' }));
app.use(cookieParser());
app.use('/api', (req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (origin && origin !== config.APP_ORIGIN) return res.status(403).json({ error: 'Origin not allowed' });
  next();
});
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));

const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
const demoLink = (token: string) => `${config.APP_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;

app.get('/api/health', (_req, res) => res.json({ status: 'ok', providerMode: claudeConfigured() ? 'claude' : ollamaConfigured() ? 'local-ai' : 'demo', message: claudeConfigured() ? 'AI extraction by Claude is enabled. Speech is transcribed locally.' : ollamaConfigured() ? 'Local AI mode: speech and visit notes are processed on this computer.' : 'Provider key not configured. Demo mode is enabled.' }));

app.post('/api/auth/register', async (req, res) => {
  const input = registerSchema.parse(req.body);
  if (!input.resume || !input.resume.fileName.toLowerCase().endsWith('.pdf') || input.resume.fileType !== 'application/pdf') return res.status(400).json({ error: 'A PDF resume is required.' });
  const resumeBytes = Buffer.from(input.resume.data, 'base64');
  if (resumeBytes.length !== input.resume.fileSize || resumeBytes.length > 200 * 1024 || resumeBytes.subarray(0, 5).toString() !== '%PDF-') return res.status(400).json({ error: 'Resume must be a valid PDF no larger than 200 KB.' });
  const existing = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) return res.status(409).json({ error: 'An account request for this email already exists.' });
  const token = randomBytes(32).toString('base64url');
  await db.user.create({ data: { name: input.name, email: input.email, preferredLanguage: input.preferredLanguage, passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }), role: 'WORKER', status: 'PENDING', resumeFileName: input.resume.fileName, resumeFileType: input.resume.fileType, resumeFileSize: input.resume.fileSize, resumePdfBase64: input.resume.data, resumeUploadedAt: new Date(), emailVerificationTokenHash: hashToken(token), emailVerificationExpiresAt: new Date(Date.now() + 24 * 3_600_000) } });
  res.status(202).json({ message: 'Registration received. Verify your email, then wait for administrator review.', verificationUrl: demoLink(token), delivery: 'local-demo-outbox' });
});

app.get('/api/auth/verify-email', async (req, res) => {
  const token = String(req.query.token ?? '');
  if (!token || token.length > 200) return res.status(400).json({ error: 'Verification link is invalid.' });
  const user = await db.user.findUnique({ where: { emailVerificationTokenHash: hashToken(token) } });
  if (!user || !user.emailVerificationExpiresAt || user.emailVerificationExpiresAt <= new Date()) return res.status(400).json({ error: 'Verification link is invalid or expired.' });
  await db.user.update({ where: { id: user.id }, data: { emailVerified: true, emailVerificationTokenHash: null, emailVerificationExpiresAt: null } });
  res.json({ message: 'Email verified. Your registration will be reviewed by an administrator.' });
});

app.post('/api/auth/resend-verification', async (req, res) => {
  const input = resendVerificationSchema.parse(req.body);
  const user = await db.user.findUnique({ where: { email: input.email }, select: { id: true, emailVerified: true, role: true } });
  if (!user || user.role !== 'WORKER' || user.emailVerified) return res.status(400).json({ error: 'No pending worker email verification was found for this address.' });
  const token = randomBytes(32).toString('base64url');
  await db.user.update({ where: { id: user.id }, data: { emailVerificationTokenHash: hashToken(token), emailVerificationExpiresAt: new Date(Date.now() + 24 * 3_600_000) } });
  res.json({ message: 'A new local demo verification link was created.', verificationUrl: demoLink(token) });
});

app.post('/api/auth/login', async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await db.user.findUnique({ where: { email: input.email } });
  const generic = () => res.status(401).json({ error: 'Invalid credentials or account unavailable' });
  if (!user) return generic();
  if (user.status === 'SUSPENDED') return res.status(403).json({ error: user.reapplyAfter ? `Your profile was rejected. You may register again after ${user.reapplyAfter.toISOString().slice(0, 10)}.` : 'Your access has been suspended by an administrator.' });
  if (user.status === 'PENDING') return res.status(403).json({ error: 'Your registration is still under administrator review. You will be able to sign in after it is approved.' });
  if (user.status !== 'ACTIVE' || user.lockedUntil && user.lockedUntil > new Date()) return generic();
  if (user.role === 'WORKER' && !user.emailVerified) return res.status(403).json({ error: 'Please verify your email before signing in.' });
  if (!await argon2.verify(user.passwordHash, input.password)) {
    await db.user.update({ where: { id: user.id }, data: { failedLoginCount: { increment: 1 }, lockedUntil: user.failedLoginCount >= 4 ? new Date(Date.now() + 15 * 60_000) : null } });
    return generic();
  }
  if (user.mfaEnabled && (!input.totpCode || !user.totpSecretEncrypted || !authenticator.check(input.totpCode, user.totpSecretEncrypted))) return res.status(401).json({ error: 'MFA verification required or invalid' });
  const session = await createSession(user.id);
  await db.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });
  res.cookie('av_session', session.token, sessionCookie).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, preferredLanguage: user.preferredLanguage } });
});

app.post('/api/auth/mfa/setup', authenticate, requireRole('WORKER'), async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.user!.id }, select: { email: true, mfaEnabled: true, totpSecretEncrypted: true } });
  if (!user) return res.status(404).json({ error: 'Account not found' });
  if (user.mfaEnabled) return res.status(409).json({ error: 'MFA is already enabled.' });
  const secret = user.totpSecretEncrypted ?? authenticator.generateSecret();
  await db.user.update({ where: { id: req.user!.id }, data: { totpSecretEncrypted: secret } });
  res.json({ secret, uri: authenticator.keyuri(user.email, 'AshaVaani', secret) });
});
app.post('/api/auth/mfa/confirm', authenticate, requireRole('WORKER'), async (req, res) => {
  const input = totpSchema.parse(req.body);
  const user = await db.user.findUnique({ where: { id: req.user!.id }, select: { totpSecretEncrypted: true } });
  if (!user?.totpSecretEncrypted || !authenticator.check(input.totpCode, user.totpSecretEncrypted)) return res.status(400).json({ error: 'That authenticator code is invalid.' });
  await db.user.update({ where: { id: req.user!.id }, data: { mfaEnabled: true } });
  res.json({ message: 'Worker MFA is enabled. Future logins require an authenticator code.' });
});

app.post('/api/auth/logout', authenticate, async (req, res) => {
  await db.session.update({ where: { id: req.sessionId! }, data: { revokedAt: new Date() } });
  res.clearCookie('av_session', sessionCookie).status(204).end();
});
app.post('/api/auth/logout-all', authenticate, async (req, res) => {
  await db.session.updateMany({ where: { userId: req.user!.id, revokedAt: null }, data: { revokedAt: new Date() } });
  res.clearCookie('av_session', sessionCookie).status(204).end();
});
app.get('/api/auth/me', authenticate, (req, res) => res.json({ user: req.user }));
app.patch('/api/profile/language', authenticate, requireRole('WORKER'), async (req, res) => { const input = profileLanguageSchema.parse(req.body); const user = await db.user.update({ where: { id: req.user!.id }, data: { preferredLanguage: input.preferredLanguage }, select: { id: true, name: true, email: true, role: true, preferredLanguage: true } }); res.json({ user }); });

app.post('/api/voice/extract', authenticate, requireRole('WORKER'), rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }), async (req, res) => {
  const transcript = String(req.body?.transcript ?? '');
  if (!transcript.trim() || transcript.length > 5000) return res.status(400).json({ error: 'Transcript is required and must be under 5,000 characters.' });
  const language = String(req.body?.language ?? req.user!.preferredLanguage).slice(0, 20);
  // Engines in order of quality; each failure falls through to the next. Never log the transcript.
  const engines: [string, boolean, typeof extractWithClaude][] = [['claude', claudeConfigured(), extractWithClaude], ['local-ai', ollamaConfigured(), extractWithOllama]];
  for (const [name, enabled, run] of engines) {
    if (!enabled) continue;
    try {
      const extraction = await run(transcript, language);
      return res.json({ extraction, clarification: nextClarification(extraction), providerMode: name });
    } catch (err) {
      console.error(`${name} extraction failed:`, err instanceof Error ? `${err.name}: ${err.message.slice(0, 80)}` : 'unknown');
    }
  }
  const extraction = extractDemo(transcript, language);
  res.json({ extraction, clarification: nextClarification(extraction), providerMode: 'demo', notice: claudeConfigured() || ollamaConfigured() ? 'AI extraction was unavailable, so the basic keyword extractor was used. Check every point carefully.' : undefined });
});

app.get('/api/voice/status', authenticate, (_req, res) => res.json({ whisper: Boolean(config.STT_URL) }));

// Audio is streamed to the local Whisper service and never stored or logged.
app.post('/api/voice/transcribe', authenticate, requireRole('WORKER'), rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }), express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '12mb' }), async (req, res) => {
  if (!config.STT_URL) return res.status(503).json({ error: 'Speech service is not configured. Type the summary instead.' });
  if (!Buffer.isBuffer(req.body) || req.body.length < 1000) return res.status(400).json({ error: 'No audio was received. Check the selected microphone and try again.' });
  const language = String(req.query.language ?? req.user!.preferredLanguage).slice(0, 12);
  const upstream = await fetch(`${config.STT_URL}/transcribe?language=${encodeURIComponent(language)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(req.body), signal: AbortSignal.timeout(120_000) }).catch(() => null);
  if (!upstream) return res.status(502).json({ error: 'Speech service is not reachable. Try again or type the summary instead.' });
  if (upstream.status === 422) return res.status(422).json({ error: 'The recording could not be read. Please record again.' });
  if (!upstream.ok) return res.status(502).json({ error: 'Speech service failed. Try again or type the summary instead.' });
  const data = await upstream.json() as { text: string; language: string; durationSeconds: number };
  res.json({ text: data.text, language: data.language, durationSeconds: data.durationSeconds });
});

app.post('/api/visits/confirm', authenticate, requireRole('WORKER'), async (req, res) => {
  const input = confirmVisitSchema.parse(req.body);
  const existing = await db.visit.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { activities: true } });
  if (existing) return res.json({ visit: existing, duplicatePrevented: true });
  const visit = await db.$transaction(async tx => {
    const created = await tx.visit.create({ data: { workerId: req.user!.id, visitDate: new Date(), status: 'CONFIRMED', language: input.language, summary: input.transcript.slice(0, 500), idempotencyKey: input.idempotencyKey, confirmedAt: new Date(), activities: { create: input.activities.map(a => ({ category: a.category, quantity: a.quantity, details: a })) } }, include: { activities: true } });
    await tx.confirmationEvent.create({ data: { visitId: created.id, confirmedById: req.user!.id, summaryHash: createHash('sha256').update(JSON.stringify({ transcript: input.transcript, activities: input.activities })).digest('hex') } });
    await tx.auditEvent.create({ data: { actorId: req.user!.id, action: 'VISIT_CONFIRMED', resourceType: 'Visit' } });
    return created;
  });
  res.status(201).json({ visit, duplicatePrevented: false });
});

app.get('/api/dashboard', authenticate, requireRole('WORKER'), async (req, res) => {
  const [visits, followUps, households] = await Promise.all([
    db.visit.findMany({ where: { workerId: req.user!.id }, orderBy: { visitDate: 'desc' }, take: 8, include: { activities: true } }),
    db.followUpTask.findMany({ where: { assignedWorkerId: req.user!.id, status: 'PENDING' }, orderBy: { dueDate: 'asc' }, take: 8 }),
    db.household.findMany({ where: { workerId: req.user!.id, archivedAt: null }, take: 12 })
  ]);
  res.json({ visits, followUps, households, summary: { visitsToday: visits.filter(v => v.visitDate.toDateString() === new Date().toDateString()).length, pendingFollowUps: followUps.length, assignedHouseholds: households.length } });
});

const csvCell = (value: unknown) => {
  const text = String(value ?? '');
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};
app.get('/api/exports/visits.csv', authenticate, requireRole('WORKER'), async (req, res) => {
  const visits = await db.visit.findMany({ where: { workerId: req.user!.id, status: 'CONFIRMED' }, include: { activities: true }, orderBy: { visitDate: 'desc' }, take: 1000 });
  const rows = [['visit_id', 'date', 'language', 'activity_category', 'quantity'], ...visits.flatMap(v => v.activities.map(a => [v.id, v.visitDate.toISOString(), v.language, a.category, a.quantity]))];
  await db.auditEvent.create({ data: { actorId: req.user!.id, action: 'VISITS_EXPORTED', resourceType: 'Visit', metadata: { count: visits.length, format: 'csv' } } });
  res.type('text/csv').attachment('ashavaani-visits.csv').send(rows.map(row => row.map(csvCell).join(',')).join('\r\n'));
});

app.post('/api/account/deletion-request', authenticate, async (req, res) => {
  const request = await db.accountDeletionRequest.create({ data: { userId: req.user!.id, status: 'PENDING' } });
  await db.auditEvent.create({ data: { actorId: req.user!.id, action: 'ACCOUNT_DELETION_REQUESTED', resourceType: 'User' } });
  res.status(202).json({ request: { id: request.id, status: request.status, createdAt: request.createdAt } });
});

app.get('/api/notifications', authenticate, async (req, res) => res.json({ notifications: await db.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 20 }) }));

app.get('/api/admin/visits', authenticate, requireRole('ADMIN'), async (_req, res) => { const visits = await db.visit.findMany({ orderBy: { visitDate: 'desc' }, take: 200, include: { worker: { select: { name: true, email: true } }, activities: { select: { category: true, quantity: true, details: true } } } }); res.json({ visits: visits.map(v => ({ id: v.id, visitDate: v.visitDate, status: v.status, language: v.language, worker: v.worker, activities: v.activities.map(a => { const d = a.details && typeof a.details === 'object' ? a.details as Record<string, unknown> : {}; return { category: a.category, quantity: a.quantity, householdCode: d.householdCode ?? null, beneficiaryName: d.beneficiaryName ?? null, date: d.date ?? null, destination: d.destination ?? null, notes: d.notes ?? null }; }) })) }); });
app.patch('/api/admin/visits/:id/cancel', authenticate, requireRole('ADMIN'), async (req, res) => { adminVisitCancelSchema.parse(req.body); const id = String(req.params.id); const visit = await db.visit.findUnique({ where: { id }, select: { id: true, status: true } }); if (!visit) return res.status(404).json({ error: 'Visit not found.' }); if (visit.status === 'CANCELLED') return res.json({ visit }); const updated = await db.visit.update({ where: { id }, data: { status: 'CANCELLED' }, select: { id: true, status: true } }); await db.auditEvent.create({ data: { actorId: req.user!.id, action: 'VISIT_CANCELLED_BY_ADMIN', resourceType: 'Visit' } }); res.json({ visit: updated }); });

app.get('/api/admin/summary', authenticate, requireRole('ADMIN'), async (_req, res) => {
  const [approvedWorkers, pendingRegistrations, activeUsers, visits, languages] = await Promise.all([
    db.user.count({ where: { role: 'WORKER', status: 'ACTIVE' } }), db.user.count({ where: { role: 'WORKER', status: 'PENDING' } }), db.user.count({ where: { status: 'ACTIVE' } }), db.visit.count({ where: { status: 'CONFIRMED' } }), db.user.groupBy({ by: ['preferredLanguage'], _count: true })
  ]);
  res.json({ approvedWorkers, pendingRegistrations, activeUsers, visits, languages, provider: { mode: config.PROVIDER_MODE, configured: config.PROVIDER_MODE === 'configured' } });
});

app.get('/api/admin/registrations', authenticate, requireRole('ADMIN'), async (_req, res) => res.json({ registrations: await db.user.findMany({ where: { role: 'WORKER', status: 'PENDING' }, select: { id: true, name: true, email: true, createdAt: true, resumeFileName: true, resumeFileSize: true, resumeUploadedAt: true } }) }));
app.get('/api/admin/workers', authenticate, requireRole('ADMIN'), async (_req, res) => res.json({ workers: await db.user.findMany({ where: { role: 'WORKER' }, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, email: true, status: true, emailVerified: true, preferredLanguage: true, createdAt: true, resumeFileName: true, resumeFileSize: true, resumeUploadedAt: true, resumeScore: true, resumeRating: true, resumeReview: true, resumeReviewedAt: true } }) }));
app.patch('/api/admin/workers/:id/status', authenticate, requireRole('ADMIN'), async (req, res) => { const input = adminWorkerStatusSchema.parse(req.body); const id = String(req.params.id); const worker = await db.user.findFirst({ where: { id, role: 'WORKER' }, select: { id: true, name: true, email: true } }); if (!worker) return res.status(404).json({ error: 'Worker not found.' }); if (input.status === 'SUSPENDED') await db.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }); const updated = await db.user.update({ where: { id }, data: { status: input.status, reapplyAfter: null }, select: { id: true, name: true, email: true, status: true } }); await db.notification.create({ data: { userId: id, type: input.status === 'SUSPENDED' ? 'ACCESS_SUSPENDED' : 'ACCESS_RESTORED', title: input.status === 'SUSPENDED' ? 'Worker access suspended' : 'Worker access restored', body: input.status === 'SUSPENDED' ? 'An administrator suspended access to your worker account.' : 'An administrator restored access to your worker account.' } }); await db.auditEvent.create({ data: { actorId: req.user!.id, action: input.status === 'SUSPENDED' ? 'WORKER_ACCESS_SUSPENDED' : 'WORKER_ACCESS_RESTORED', resourceType: 'User' } }); res.json({ worker: updated }); });
app.get('/api/admin/workers/:id/resume', authenticate, requireRole('ADMIN'), async (req, res) => { const worker = await db.user.findFirst({ where: { id: String(req.params.id), role: 'WORKER' }, select: { resumePdfBase64: true, resumeFileName: true } }); if (!worker?.resumePdfBase64) return res.status(404).json({ error: 'Resume not available.' }); res.type('application/pdf').setHeader('Content-Disposition', `inline; filename="${(worker.resumeFileName??'resume.pdf').replace(/[^a-zA-Z0-9._-]/g, '_')}"`).send(Buffer.from(worker.resumePdfBase64, 'base64')); });
app.post('/api/admin/workers/:id/resume/score', authenticate, requireRole('ADMIN'), async (req, res) => { const id = String(req.params.id); const worker = await db.user.findFirst({ where: { id, role: 'WORKER' }, select: { resumePdfBase64: true } }); if (!worker?.resumePdfBase64) return res.status(404).json({ error: 'Resume not available.' }); try { const review = await scoreResumeWithOllama(textFromPdfBase64(worker.resumePdfBase64)); const saved = await db.user.update({ where: { id }, data: { resumeScore: review.score, resumeRating: review.rating, resumeReview: JSON.stringify({ summary: review.summary, strengths: review.strengths, concerns: review.concerns }), resumeReviewedAt: new Date() }, select: { resumeScore: true, resumeRating: true, resumeReview: true, resumeReviewedAt: true } }); res.json({ review: { ...review, reviewedAt: saved.resumeReviewedAt } }); } catch (error) { res.status(502).json({ error: error instanceof Error ? error.message : 'Local AI resume review failed.' }); } });
app.patch('/api/admin/registrations/:id', authenticate, requireRole('ADMIN'), async (req, res) => {
  const status = req.body?.approved === true ? 'ACTIVE' : 'SUSPENDED';
  const reapplyAfter = status === 'SUSPENDED' ? new Date(Date.now() + 90 * 24 * 3_600_000) : null;
  const user = await db.user.update({ where: { id: String(req.params.id), role: 'WORKER' }, data: { status, reapplyAfter }, select: { id: true, status: true, email: true, name: true } });
  await db.notification.create({ data: { userId: user.id, type: status === 'ACTIVE' ? 'APPLICATION_APPROVED' : 'APPLICATION_REJECTED', title: status === 'ACTIVE' ? 'Worker application approved' : 'Worker application rejected', body: status === 'ACTIVE' ? 'Your worker application was approved. Sign in, verify your email, and set up Authenticator MFA.' : `Your worker application was rejected. You may register again after ${reapplyAfter!.toISOString().slice(0, 10)}.` } });
  await db.auditEvent.create({ data: { actorId: req.user!.id, action: status === 'ACTIVE' ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED', resourceType: 'User' } });
  res.json({ user });
});

if (config.NODE_ENV === 'production') {
  const clientDir = path.resolve('dist/client');
  app.use(express.static(clientDir, { index: false }));
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')));
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ZodError) return res.status(400).json({ error: 'Validation failed', issues: err.issues.map(i => ({ path: i.path.join('.'), message: i.message })) });
  console.error('Request failed', err instanceof Error ? err.message : 'unknown');
  res.status(500).json({ error: 'The request could not be completed.' });
});

app.listen(config.PORT, () => console.log(`AshaVaani API listening on http://localhost:${config.PORT}`));

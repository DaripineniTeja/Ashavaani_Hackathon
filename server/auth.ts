import { createHash, randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Role, User } from '@prisma/client';
import { db } from './db.js';
import { config } from './config.js';

declare global {
  namespace Express { interface Request { user?: Pick<User, 'id' | 'email' | 'name' | 'role' | 'status' | 'preferredLanguage'>; sessionId?: string } }
}

const hash = (value: string) => createHash('sha256').update(`${config.SESSION_SECRET}:${value}`).digest('hex');

export async function createSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + config.SESSION_TTL_HOURS * 3_600_000);
  await db.session.create({ data: { userId, tokenHash: hash(token), expiresAt } });
  return { token, expiresAt };
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.av_session as string | undefined;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  const session = await db.session.findUnique({ where: { tokenHash: hash(token) }, include: { user: { select: { id: true, email: true, name: true, role: true, status: true, preferredLanguage: true } } } });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.status !== 'ACTIVE') return res.status(401).json({ error: 'Session expired or invalid' });
  req.user = session.user;
  req.sessionId = session.id;
  next();
}

export const requireRole = (...roles: Role[]) => (req: Request, res: Response, next: NextFunction) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Not authorised' });
  next();
};

export const sessionCookie = { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/', maxAge: config.SESSION_TTL_HOURS * 3_600_000 };

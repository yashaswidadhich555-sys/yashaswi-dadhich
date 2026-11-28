import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  getOrCreateGoogleUser,
  getUserByUid,
} from '../db/repository.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SESSION_SECRET;
}

export interface SessionTokenPayload {
  uid: string;
  email: string;
  exp: number;
}

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string | null;
  role: string;
  authProvider: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signCustomSessionToken(uid: string, email: string): string {
  const payload: SessionTokenPayload = {
    uid,
    email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `vespera.${encoded}.${signature}`;
}

export function verifyCustomSessionToken(token: string): SessionTokenPayload | null {
  if (!token.startsWith('vespera.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (!parsed.uid || !parsed.email || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  try {
    // 1. Check custom email/password Bearer session token
    if (token.startsWith('vespera.')) {
      const payload = verifyCustomSessionToken(token);
      if (!payload) {
        res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
        return;
      }
      const dbUser = await getUserByUid(payload.uid);
      if (!dbUser) {
        res.status(401).json({ error: 'Account not found.' });
        return;
      }
      if (!dbUser.isActive) {
        res.status(403).json({ error: 'This account has been suspended by an administrator.' });
        return;
      }
      req.authUser = {
        uid: dbUser.uid,
        email: dbUser.email,
        displayName: dbUser.displayName,
        photoUrl: dbUser.photoUrl,
        role: dbUser.role,
        authProvider: dbUser.authProvider,
        isActive: dbUser.isActive,
      };
      next();
      return;
    }

    // 2. Verify Firebase ID Token (Google Sign-In)
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@firebase.local`;
    const dbUser = await getOrCreateGoogleUser(
      decoded.uid,
      email,
      decoded.name || email.split('@')[0],
      decoded.picture || null
    );

    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    req.authUser = {
      uid: dbUser.uid,
      email: dbUser.email,
      displayName: dbUser.displayName,
      photoUrl: dbUser.photoUrl,
      role: dbUser.role,
      authProvider: dbUser.authProvider,
      isActive: dbUser.isActive,
    };
    next();
  } catch (error) {
    console.error('Authentication verification failed:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.authUser) {
    res.status(401).json({ error: 'Unauthorized.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator access required.' });
    return;
  }
  next();
};

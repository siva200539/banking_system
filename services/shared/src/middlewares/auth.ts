import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { db } from '../utils/db';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'super_secure_banking_secret_key_1042';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    username: string;
    role: 'USER' | 'ADMIN' | 'SOC_ANALYST';
    status: 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
    deviceFingerprint?: string;
  };
}

export const requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token is missing or malformed' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      id: string;
      username: string;
      role: 'USER' | 'ADMIN' | 'SOC_ANALYST';
      deviceFingerprint: string;
    };

    // Verify user is still active in database
    const userRes = await db.query('SELECT status FROM users WHERE id = $1', [decoded.id]);
    if (userRes.rows.length === 0) {
      return res.status(403).json({ error: 'User account not found' });
    }

    const status = userRes.rows[0].status;
    if (status !== 'ACTIVE') {
      return res.status(403).json({ error: `Your account is ${status}. Access denied.` });
    }

    req.user = {
      id: decoded.id,
      username: decoded.username,
      role: decoded.role,
      status: status,
      deviceFingerprint: decoded.deviceFingerprint,
    };

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
};

export const requireRole = (allowedRoles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Unauthorized role. Access denied.' });
    }

    next();
  };
};

import { Request, Response, NextFunction } from 'express';
import { eventBroker } from '../utils/kafka';

// Simple check for common SQL injection strings
const SQL_INJECTION_PATTERN = /(\bSELECT\b|\bUNION\b|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bDROP\b|\bOR\b\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?|--|#|\/\*)/i;

// Simple check for common XSS scripts
const XSS_PATTERN = /(<script\b[^>]*>|[\s\r\n]on\w+\s*=|javascript:|href\s*=\s*['"]?javascript:|eval\(|unescape\(|document\.cookie)/i;

function hasPayloadInjection(val: any): { hasInjection: boolean; type: 'SQL_INJECTION' | 'XSS_ATTEMPT' | null } {
  if (typeof val === 'string') {
    if (SQL_INJECTION_PATTERN.test(val)) {
      return { hasInjection: true, type: 'SQL_INJECTION' };
    }
    if (XSS_PATTERN.test(val)) {
      return { hasInjection: true, type: 'XSS_ATTEMPT' };
    }
  } else if (typeof val === 'object' && val !== null) {
    for (const key in val) {
      if (Object.prototype.hasOwnProperty.call(val, key)) {
        const result = hasPayloadInjection(val[key]);
        if (result.hasInjection) return result;
      }
    }
  }
  return { hasInjection: false, type: null };
}

export const detectInjections = async (req: Request, res: Response, next: NextFunction) => {
  const checkTargets = [req.body, req.query, req.params];

  for (const target of checkTargets) {
    if (target) {
      const check = hasPayloadInjection(target);
      if (check.hasInjection && check.type) {
        const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
        const deviceFingerprint = (req.headers['x-device-fingerprint'] as string) || 'unknown';

        const securityEvent = {
          eventType: check.type,
          severity: 'CRITICAL',
          description: `Detected suspicious ${check.type} signature in payload`,
          ipAddress,
          deviceFingerprint,
          metadata: {
            url: req.originalUrl,
            method: req.method,
            headers: req.headers,
          },
          timestamp: new Date()
        };

        // Publish security warning
        await eventBroker.publish('security-events', securityEvent);

        return res.status(400).json({
          error: 'Security validation failed. Suspicious payload detected.'
        });
      }
    }
  }

  next();
};

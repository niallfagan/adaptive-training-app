import { Request, Response, NextFunction } from 'express';
import { getConfig } from './config';

/**
 * Middleware to authenticate requests using an Authorization: Bearer <secret> token
 */
export function authenticateApiKey(req: Request, res: Response, next: NextFunction): void {
  const { apiKey, authorizedUid } = getConfig();

  if (!apiKey || !authorizedUid) {
    console.error('SERVER CONFIGURATION ERROR: Server environment is missing COACH_API_KEY or AUTHORIZED_USER_UID.');
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Server security configuration is incomplete.'
      }
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader) {
    res.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Valid authentication credentials are required.'
      }
    });
    return;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    res.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Malformed Authorization header. Format must be "Bearer <token>".'
      }
    });
    return;
  }

  const token = parts[1];

  // Constant-time comparison to protect against timing attacks
  if (!compareConstantTime(token, apiKey)) {
    res.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Valid authentication is required.'
      }
    });
    return;
  }

  // Key is valid, attach authorized UID to request state for authorization
  res.locals.authorizedUid = authorizedUid;
  next();
}

/**
 * Timing attack-resistant string comparison
 */
function compareConstantTime(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

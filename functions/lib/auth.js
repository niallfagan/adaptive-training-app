"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateApiKey = authenticateApiKey;
const config_1 = require("./config");
/**
 * Middleware to authenticate requests using an Authorization: Bearer <secret> token
 */
function authenticateApiKey(req, res, next) {
    const { apiKey, authorizedUid } = (0, config_1.getConfig)();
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
function compareConstantTime(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string')
        return false;
    if (a.length !== b.length)
        return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
        result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return result === 0;
}
//# sourceMappingURL=auth.js.map
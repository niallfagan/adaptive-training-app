"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfig = getConfig;
function getConfig() {
    // Read environment variables (e.g. from functions/.env or GCP Secret Manager)
    const apiKey = process.env.COACH_API_KEY || '';
    const authorizedUid = process.env.AUTHORIZED_USER_UID || '';
    return {
        apiKey,
        authorizedUid,
    };
}
//# sourceMappingURL=config.js.map
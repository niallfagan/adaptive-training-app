/**
 * App-wide configuration for the read-only Coaching API
 */
export interface AppConfig {
  apiKey: string;
  authorizedUid: string;
}

export function getConfig(): AppConfig {
  // Read environment variables (e.g. from functions/.env or GCP Secret Manager)
  const apiKey = process.env.COACH_API_KEY || '';
  const authorizedUid = process.env.AUTHORIZED_USER_UID || '';

  return {
    apiKey,
    authorizedUid,
  };
}

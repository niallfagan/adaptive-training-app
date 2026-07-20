import type { Response } from 'express';
import type { ValidationError } from './shared/workoutImportValidation';

export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'INVALID_JSON'
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'UNAUTHORIZED'
  | 'METHOD_NOT_ALLOWED'
  | 'WRITE_NOT_IMPLEMENTED'
  | 'IDEMPOTENCY_CONFLICT'
  | 'DUPLICATE_RISK'
  | 'UNKNOWN_EXERCISE'
  | 'CANONICAL_EXERCISE_MISMATCH'
  | 'LOCATION_REQUIRED'
  | 'LOCATION_INVALID'
  | 'WORKOUT_NOT_FOUND'
  | 'WORKOUT_NOT_PLANNED'
  | 'PLAN_VERSION_CONFLICT'
  | 'INTERNAL_ERROR';

export interface ApiErrorDetail {
  path?: string;
  message: string;
  value?: unknown;
  candidates?: string[];
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export class ApiError extends Error {
  static [Symbol.hasInstance](value: unknown): boolean {
    return value instanceof Error &&
      (value as { name?: unknown }).name === 'ApiError' &&
      typeof (value as { code?: unknown }).code === 'string' &&
      typeof (value as { statusCode?: unknown }).statusCode === 'number';
  }

  constructor(
    public readonly statusCode: number,
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function validationErrorsToDetails(
  errors: ValidationError[]
): ApiErrorDetail[] {
  return errors.map(error => ({
    path: error.path,
    message: error.message,
    value: error.value,
    candidates: error.candidates
  }));
}

export function sendApiError(
  res: Response,
  error: ApiError
): void {
  const response: ApiErrorResponse = {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details && error.details.length > 0
        ? { details: error.details }
        : {})
    }
  };

  res.status(error.statusCode).json(response);
}

export function sendUnexpectedError(
  res: Response,
  message: string
): void {
  sendApiError(
    res,
    new ApiError(500, 'INTERNAL_ERROR', message)
  );
}

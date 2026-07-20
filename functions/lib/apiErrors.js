"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.validationErrorsToDetails = validationErrorsToDetails;
exports.sendApiError = sendApiError;
exports.sendUnexpectedError = sendUnexpectedError;
class ApiError extends Error {
    statusCode;
    code;
    details;
    static [Symbol.hasInstance](value) {
        return value instanceof Error &&
            value.name === 'ApiError' &&
            typeof value.code === 'string' &&
            typeof value.statusCode === 'number';
    }
    constructor(statusCode, code, message, details) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
        this.name = 'ApiError';
    }
}
exports.ApiError = ApiError;
function validationErrorsToDetails(errors) {
    return errors.map(error => ({
        path: error.path,
        message: error.message,
        value: error.value,
        candidates: error.candidates
    }));
}
function sendApiError(res, error) {
    const response = {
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
function sendUnexpectedError(res, message) {
    sendApiError(res, new ApiError(500, 'INTERNAL_ERROR', message));
}
//# sourceMappingURL=apiErrors.js.map
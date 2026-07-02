"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serializeTimestamp = serializeTimestamp;
exports.serializeDocument = serializeDocument;
const firestore_1 = require("firebase-admin/firestore");
/**
 * Safe utility to serialize a single Firestore timestamp or timestamp-like object to ISO 8601
 */
function serializeTimestamp(timestamp) {
    if (!timestamp)
        return null;
    // Instance of admin SDK Timestamp
    if (timestamp instanceof firestore_1.Timestamp) {
        return timestamp.toDate().toISOString();
    }
    // Custom helper for client SDK Timestamp or mock object with toDate()
    if (typeof timestamp.toDate === 'function') {
        return timestamp.toDate().toISOString();
    }
    // Admin SDK internal or raw JSON representation of Timestamp {_seconds, _nanoseconds}
    if (timestamp._seconds !== undefined) {
        return new Date(timestamp._seconds * 1000).toISOString();
    }
    // Standard Date
    if (timestamp instanceof Date) {
        return timestamp.toISOString();
    }
    // If already a string, return as is
    if (typeof timestamp === 'string') {
        return timestamp;
    }
    return null;
}
/**
 * Safely and recursively traverses an object to convert any Firestore Timestamps to ISO 8601 strings.
 * This ensures the API response payload is completely clean, standard, and easy to parse.
 */
function serializeDocument(docData) {
    if (docData === null || docData === undefined)
        return docData;
    // If it is a timestamp directly
    const tsString = serializeTimestamp(docData);
    if (tsString !== null)
        return tsString;
    // If it is an array
    if (Array.isArray(docData)) {
        return docData.map(item => serializeDocument(item));
    }
    // If it is a simple object
    if (typeof docData === 'object') {
        // If it's a Firestore Timestamp instance, handle it
        if (docData instanceof firestore_1.Timestamp || docData.constructor?.name === 'Timestamp') {
            return serializeTimestamp(docData);
        }
        const serialized = {};
        for (const key of Object.keys(docData)) {
            const val = docData[key];
            // Skip undefined fields
            if (val === undefined)
                continue;
            serialized[key] = serializeDocument(val);
        }
        return serialized;
    }
    return docData;
}
//# sourceMappingURL=serialization.js.map
import { authenticateApiKey } from '../functions/src/auth';
import { serializeDocument } from '../functions/src/serialization';
import { Timestamp } from 'firebase-admin/firestore';
import { initializeApp, getApps } from 'firebase-admin/app';

// Initialize a mock admin app if not already initialized
if (getApps().length === 0) {
  initializeApp({
    projectId: 'demo-adaptive-training-app'
  });
}

// Simple test framework counters
let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passedCount++;
    console.log(`  ✅ PASS: ${message}`);
  } else {
    failedCount++;
    console.error(`  ❌ FAIL: ${message}`);
  }
}

async function runTests() {
  console.log('=== STARTING COACHING API UNIT TESTS ===\n');

  // --- 1. SERIALIZATION TESTS ---
  console.log('--- Testing Serialization ---');
  const mockTimestamp = Timestamp.fromDate(new Date('2026-07-02T12:00:00Z'));
  const testDoc = {
    workoutId: 'test-123',
    createdAt: mockTimestamp,
    nested: {
      dateField: mockTimestamp,
      simple: 'hello'
    },
    arrayField: [
      { id: 1, time: mockTimestamp },
      'string-val'
    ]
  };

  const serialized = serializeDocument(testDoc);
  assert(serialized.createdAt === '2026-07-02T12:00:00.000Z', 'Top-level timestamp serialized to ISO string');
  assert(serialized.nested.dateField === '2026-07-02T12:00:00.000Z', 'Nested timestamp serialized to ISO string');
  assert(serialized.nested.simple === 'hello', 'Primitive nested field preserved');
  assert(serialized.arrayField[0].time === '2026-07-02T12:00:00.000Z', 'Array-nested timestamp serialized to ISO string');
  assert(serialized.arrayField[1] === 'string-val', 'Array primitive preserved');

  // --- 2. AUTHENTICATION & AUTHORIZATION TESTS ---
  console.log('\n--- Testing Authentication & Authorization ---');
  
  // Set environment variables for the test
  process.env.COACH_API_KEY = 'test-secret-key';
  process.env.AUTHORIZED_USER_UID = 'user-123-uid';

  const mockRes = () => {
    const res: any = {};
    res.status = (code: number) => {
      res.statusCode = code;
      return res;
    };
    res.json = (data: any) => {
      res.jsonData = data;
      return res;
    };
    res.locals = {};
    return res;
  };

  // Test Case: Missing header
  {
    const req: any = { headers: {} };
    const res = mockRes();
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    authenticateApiKey(req, res, next);
    assert(res.statusCode === 401, 'Rejected missing Authorization header with 401');
    assert(res.jsonData?.error?.code === 'UNAUTHENTICATED', 'Missing header returns UNAUTHENTICATED error code');
    assert(!nextCalled, 'Next middleware was not called');
  }

  // Test Case: Malformed header
  {
    const req: any = { headers: { authorization: 'Basic some-credentials' } };
    const res = mockRes();
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    authenticateApiKey(req, res, next);
    assert(res.statusCode === 401, 'Rejected malformed Bearer header with 401');
    assert(!nextCalled, 'Next was not called');
  }

  // Test Case: Invalid key
  {
    const req: any = { headers: { authorization: 'Bearer wrong-key' } };
    const res = mockRes();
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    authenticateApiKey(req, res, next);
    assert(res.statusCode === 401, 'Rejected invalid API key with 401');
    assert(!nextCalled, 'Next was not called');
  }

  // Test Case: Valid key
  {
    const req: any = { headers: { authorization: 'Bearer test-secret-key' } };
    const res = mockRes();
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    authenticateApiKey(req, res, next);
    assert(res.statusCode === undefined, 'Valid key did not set error status code');
    assert(nextCalled, 'Next was successfully called');
    assert(res.locals.authorizedUid === 'user-123-uid', 'Correct authorizedUid attached to res.locals');
  }

  // Test Case: Caller-supplied parameters ignored (Security Test)
  {
    // The request contains other userIds or claims, but they must be ignored in favor of configured server-side AUTHORIZED_USER_UID
    const req: any = {
      headers: { authorization: 'Bearer test-secret-key' },
      body: { userId: 'hacker-uid', email: 'attacker@example.com' },
      query: { uid: 'hacker-uid' }
    };
    const res = mockRes();
    let nextCalled = false;
    const next = () => { nextCalled = true; };

    authenticateApiKey(req, res, next);
    assert(res.locals.authorizedUid === 'user-123-uid', 'Hacker body/query parameters completely ignored, bound securely to authorizedUid');
  }

  console.log(`\n=== UNIT TEST SUMMARY ===`);
  console.log(`  Passed: ${passedCount}`);
  console.log(`  Failed: ${failedCount}`);

  if (failedCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Test run crashed:', err);
  process.exit(1);
});

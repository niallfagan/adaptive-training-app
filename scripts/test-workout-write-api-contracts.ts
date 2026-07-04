import {
  ApiError,
  sendApiError,
  validationErrorsToDetails
} from '../functions/src/apiErrors';

function assert(
  condition: unknown,
  message: string
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function mockResponse() {
  const response: any = {
    statusCode: 200,
    body: undefined
  };

  response.status = (statusCode: number) => {
    response.statusCode = statusCode;
    return response;
  };

  response.json = (body: unknown) => {
    response.body = body;
    return response;
  };

  return response;
}

console.log('=== WORKOUT WRITE API CONTRACT TESTS ===');

const details = validationErrorsToDetails([
  {
    path: 'blocks[0].exercises[0].exerciseId',
    value: 'EX9999',
    message: 'Exercise ID was not found.',
    candidates: ['EX0001']
  }
]);

assert(details.length === 1, 'Validation detail should map.');
assert(
  details[0].path ===
    'blocks[0].exercises[0].exerciseId',
  'Validation detail path should be preserved.'
);

console.log('[PASS] Validation errors map to API details.');

const response = mockResponse();

sendApiError(
  response,
  new ApiError(
    400,
    'VALIDATION_ERROR',
    'The workout payload failed validation.',
    details
  )
);

assert(response.statusCode === 400, 'Status should be 400.');
assert(
  response.body.success === false,
  'Error response should set success=false.'
);
assert(
  response.body.error.code === 'VALIDATION_ERROR',
  'Error code should be stable.'
);
assert(
  response.body.error.details[0].path ===
    'blocks[0].exercises[0].exerciseId',
  'Error detail should remain machine-readable.'
);

console.log('[PASS] Stable error envelope is emitted.');
console.log('ALL WORKOUT WRITE API CONTRACT TESTS PASSED.');

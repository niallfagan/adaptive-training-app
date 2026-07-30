import test from 'node:test';

test('unsafe local Firebase configurations fail before initialization', async () => {
  await import('../../scripts/local/test-isolation');
});

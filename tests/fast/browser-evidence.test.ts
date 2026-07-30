import test from 'node:test';

test('browser-evidence parser and uploaded inventory rules', async () => {
  await import('../../scripts/local/test-browser-evidence');
});

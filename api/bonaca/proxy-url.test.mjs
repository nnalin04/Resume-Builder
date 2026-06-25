import assert from 'node:assert/strict';
import test from 'node:test';

import { buildBonacaTarget } from './proxy-url.mjs';

test('forwards the complete Bonaca API path', () => {
  assert.equal(
    buildBonacaTarget(
      'http://80.225.223.142:8090',
      '/api/bonaca/api/v1/auth/otp/request',
    ),
    'http://80.225.223.142:8090/api/v1/auth/otp/request',
  );
});

test('preserves the query string', () => {
  assert.equal(
    buildBonacaTarget(
      'http://80.225.223.142:8090/',
      '/api/bonaca/api/v1/members/abc/metrics/steps?range=7d',
    ),
    'http://80.225.223.142:8090/api/v1/members/abc/metrics/steps?range=7d',
  );
});

test('rejects requests outside the Bonaca route', () => {
  assert.throws(
    () => buildBonacaTarget('http://80.225.223.142:8090', '/api/auth/me'),
    /Invalid Bonaca proxy path/,
  );
});

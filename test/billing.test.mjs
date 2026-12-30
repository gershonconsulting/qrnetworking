import test from 'node:test';
import assert from 'node:assert/strict';
import { canSave, paymentsLive } from '../src/billing.js';

test('nobody is blocked while Stripe is in test mode', () => {
  const full = { scan_count: 500, contact_credits: 0, pass_until: '' }, wh = { STRIPE_WEBHOOK_SECRET: 'whsec_x' };
  assert.equal(canSave({}, full), true);
  for (const k of ['sk_test_1', 'rk_test_1']) assert.equal(canSave({ ...wh, STRIPE_SECRET_KEY: k }, full), true);
  for (const k of ['sk_live_1', 'rk_live_1']) assert.equal(canSave({ ...wh, STRIPE_SECRET_KEY: k }, full), false);
  assert.equal(paymentsLive({ ...wh, STRIPE_SECRET_KEY: 'sk_test_1', PAYMENTS_TEST: '1' }), true);
});

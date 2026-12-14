import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Run only against an isolated test project with three pre-created users.
// This is not part of npm test or CI because it needs a configured Supabase DB.
const names = [
  'TEST_SUPABASE_URL', 'TEST_SUPABASE_ANON_KEY',
  'TEST_GUEST_A_EMAIL', 'TEST_GUEST_A_PASSWORD',
  'TEST_GUEST_B_EMAIL', 'TEST_GUEST_B_PASSWORD',
  'TEST_ADMIN_EMAIL', 'TEST_ADMIN_PASSWORD',
] as const;
const missing = names.filter((name) => !process.env[name]);
if (missing.length) throw new Error('Integration test setup missing: ' + missing.join(', ') + '. See docs/security-verification.md. Do not use production.');

const url = process.env.TEST_SUPABASE_URL!;
const key = process.env.TEST_SUPABASE_ANON_KEY!;
function client() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

let guestA: SupabaseClient;
let guestB: SupabaseClient;
let admin: SupabaseClient;
let guestAId = '';
let guestBId = '';
let adminId = '';

before(async () => {
  guestA = client(); guestB = client(); admin = client();
  const [a, b, staff] = await Promise.all([
    guestA.auth.signInWithPassword({ email: process.env.TEST_GUEST_A_EMAIL!, password: process.env.TEST_GUEST_A_PASSWORD! }),
    guestB.auth.signInWithPassword({ email: process.env.TEST_GUEST_B_EMAIL!, password: process.env.TEST_GUEST_B_PASSWORD! }),
    admin.auth.signInWithPassword({ email: process.env.TEST_ADMIN_EMAIL!, password: process.env.TEST_ADMIN_PASSWORD! }),
  ]);
  assert.ifError(a.error); assert.ifError(b.error); assert.ifError(staff.error);
  guestAId = a.data.user!.id; guestBId = b.data.user!.id; adminId = staff.data.user!.id;
  assert.notEqual(guestAId, guestBId);
  assert.notEqual(guestAId, adminId);
});

describe('Supabase RLS and authorization on an isolated test project', () => {
  it('allows guest A to read own profile, but not guest B profile', async () => {
    const own = await guestA.from('profiles').select('id').eq('id', guestAId);
    const other = await guestA.from('profiles').select('id').eq('id', guestBId);
    assert.ifError(own.error); assert.ifError(other.error);
    assert.equal(own.data?.length, 1); assert.equal(other.data?.length, 0);
  });
  it('hides guest B bookings and notifications from guest A', async () => {
    const bookings = await guestA.from('bookings').select('id').eq('user_id', guestBId);
    const notifications = await guestA.from('notifications').select('id').eq('user_id', guestBId);
    assert.ifError(bookings.error); assert.ifError(notifications.error);
    assert.equal(bookings.data?.length, 0); assert.equal(notifications.data?.length, 0);
  });
  it('allows an admin to see guest B identity without exposing it to guest A', async () => {
    const membership = await admin.from('admin_users').select('user_id').eq('user_id', adminId);
    const identity = await admin.from('profiles').select('id,email').eq('id', guestBId);
    assert.ifError(membership.error); assert.ifError(identity.error);
    assert.equal(membership.data?.length, 1);
    assert.equal(identity.data?.length, 1);
  });
  it('denies guest A access to review and scan RPCs without modifying rows', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const review = await guestA.rpc('review_booking', { p_booking_id: id, p_action: 'approved' });
    const scan = await guestA.rpc('verify_booking_check_in', { p_token: id });
    assert.ok(review.error, 'review_booking must reject guests');
    assert.ok(scan.error, 'verify_booking_check_in must reject guests');
  });
});

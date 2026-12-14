import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calculateTotal, canApprove, canCancel, canCheckIn, effectiveBookingStatus, nightsBetween, overlaps, unitsLeft } from '../lib/bookingRules';
import type { StayRecord } from '../lib/bookingRules';

const stay: StayRecord = { room_id: 'room-1', status: 'pending', check_in: '2030-06-10', check_out: '2030-06-13', checked_in_at: null };

describe('StayHaven reservation rules (client-side helpers)', () => {
  it('calculates nights and rejects an invalid date range', () => {
    assert.equal(nightsBetween('2030-06-10', '2030-06-13'), 3);
    assert.equal(nightsBetween('2030-06-13', '2030-06-10'), 0);
    assert.equal(nightsBetween('bad-date', '2030-06-13'), 0);
  });
  it('calculates subtotal, 12 percent fee and total', () => {
    assert.deepEqual(calculateTotal(310, 3), { subtotal: 930, serviceFee: 111.6, total: 1041.6 });
    assert.throws(() => calculateTotal(-5, 3));
  });
  it('detects overlap but allows adjacent checkout/check-in', () => {
    assert.equal(overlaps('2030-06-10', '2030-06-13', '2030-06-12', '2030-06-15'), true);
    assert.equal(overlaps('2030-06-10', '2030-06-13', '2030-06-13', '2030-06-15'), false);
  });
  it('holds inventory for pending and approved, not cancelled stays', () => {
    const records = [stay, { ...stay, status: 'approved' as const }, { ...stay, status: 'cancelled' as const }];
    assert.equal(unitsLeft('room-1', 3, records, '2030-06-11', '2030-06-12'), 1);
    assert.equal(unitsLeft('room-1', 3, records, '2030-06-13', '2030-06-14'), 3);
    assert.equal(unitsLeft('room-1', 1, records, '2030-06-11', '2030-06-12'), 0);
  });
  it('only permits pending requests to be approved before checkout', () => {
    assert.equal(canApprove(stay, '2030-06-09'), true);
    assert.equal(canApprove({ ...stay, status: 'approved' }, '2030-06-09'), false);
    assert.equal(canApprove(stay, '2030-06-13'), false);
  });
  it('blocks cancellation from check-in onward and after check-in scan', () => {
    assert.equal(canCancel(stay, '2030-06-09'), true);
    assert.equal(canCancel(stay, '2030-06-10'), false);
    assert.equal(canCancel({ ...stay, status: 'approved', checked_in_at: '2030-06-10T09:00:00Z' }, '2030-06-09'), false);
  });
  it('accepts only approved unscanned passes during the booked dates', () => {
    assert.equal(canCheckIn(stay, '2030-06-11'), false);
    assert.equal(canCheckIn({ ...stay, status: 'approved' }, '2030-06-11'), true);
    assert.equal(canCheckIn({ ...stay, status: 'approved' }, '2030-06-13'), false);
    assert.equal(canCheckIn({ ...stay, status: 'approved', checked_in_at: '2030-06-11T10:00:00Z' }, '2030-06-11'), false);
  });
  it('moves approved past checkout into the archive without changing cancelled stays', () => {
    assert.equal(effectiveBookingStatus({ ...stay, status: 'approved' }, '2030-06-13'), 'completed');
    assert.equal(effectiveBookingStatus(stay, '2030-06-13'), 'cancelled');
    assert.equal(effectiveBookingStatus({ ...stay, status: 'cancelled' }, '2030-06-13'), 'cancelled');
  });
});

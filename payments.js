import { createHmac } from 'node:crypto';
import { equal, randomToken } from './auth.js';
import { get, run, all, setting, transaction } from './db.js';

export const sandboxEnabled = () => process.env.ROAMLY_SANDBOX === '1' && setting('sandbox') === '1';
const sign = (reference, outcome) => createHmac('sha256', process.env.ROAMLY_SANDBOX_KEY || sandboxKey)
  .update(reference + ':' + outcome).digest('hex');
const sandboxKey = randomToken();

export function availableSlots(placeId) {
  return all(`SELECT s.*, s.capacity-(SELECT count(*) FROM bookings b WHERE b.slot_id=s.id AND
    (b.state IN ('confirmed','completed') OR (b.state='pending' AND b.expires>?))) AS remaining
    FROM slots s WHERE s.place_id=? AND s.starts>? ORDER BY s.starts`, Date.now(), placeId, new Date().toISOString());
}
export function createPayment({ userId, businessId = null, slotId, plan, coupon = '' }, fail) {
  if (!sandboxEnabled()) fail(503, 'Sandbox checkout is disabled.');
  return transaction(() => {
    let bookingId = null;
    let kind = plan;
    let amount = ['subscription','promotion'].includes(plan) ? Number(setting(plan + 'Price')) : undefined;
    let discount = 0;
    if (slotId) {
      const slot = get(`SELECT s.*,p.price,p.business_id FROM slots s JOIN places p ON p.id=s.place_id
        WHERE s.id=? AND p.bookable=1 AND p.state='published' AND s.starts>?`, slotId, new Date().toISOString());
      if (!slot) fail(404, 'Availability is no longer offered.');
      const existing = get(`SELECT p.id FROM bookings b JOIN payments p ON p.booking_id=b.id
        WHERE b.slot_id=? AND b.user_id=? AND b.state='pending' AND b.expires>?`, slotId, userId, Date.now());
      if (existing) return existing;
      if (get('SELECT id FROM bookings WHERE slot_id=? AND user_id=? AND state IN (\'confirmed\',\'completed\')', slotId, userId)) {
        fail(409, 'You already booked this time.');
      }
      if (availableSlots(slot.place_id).find(item => item.id === slot.id)?.remaining < 1) fail(409, 'This time is sold out.');
      amount = slot.price;
      if (coupon) {
        if (!setting('couponCode') || coupon.toUpperCase() !== setting('couponCode')) fail(400,'This coupon is unavailable.');
        discount = Math.floor(amount * Number(setting('couponPercent')) / 100);
        amount -= discount;
      }
      kind = 'booking';
      businessId = slot.business_id;
      bookingId = run('INSERT INTO bookings (slot_id,user_id,amount,expires) VALUES (?,?,?,?)',
        slotId, userId, amount, Date.now() + 10 * 60 * 1000).lastInsertRowid;
    }
    if (!Number.isInteger(amount)) fail(400, 'Choose a payment product.');
    const fee = kind === 'booking' ? Math.floor(amount * Number(setting('commissionPercent')) / 100) : amount;
    const { lastInsertRowid } = run(`INSERT INTO payments
      (booking_id,user_id,business_id,kind,amount,provider,reference,discount,platform_fee) VALUES (?,?,?,?,?,'local-sandbox',?,?,?)`,
      bookingId,userId,businessId,kind,amount,randomToken(),discount,fee);
    return { id: lastInsertRowid };
  });
}
export function simulate(payment, outcome, fail) {
  if (!sandboxEnabled()) fail(503, 'Sandbox checkout is disabled.');
  if (!['succeeded','failed','canceled','expired'].includes(outcome)) fail(400, 'Invalid sandbox outcome.');
  return applyPaymentEvent(payment.reference, outcome, sign(payment.reference, outcome), fail);
}
export function receiveSandboxWebhook(reference, outcome, signature, fail) {
  if (!sandboxEnabled() || (process.env.ROAMLY_SANDBOX_KEY?.length || 0) < 32) {
    fail(404, 'External sandbox events are disabled.');
  }
  if (!/^[a-f0-9]{64}$/.test(reference) || !['succeeded','failed','canceled','expired'].includes(outcome)) {
    fail(400, 'Invalid sandbox event.');
  }
  return applyPaymentEvent(reference,outcome,signature,fail);
}
function applyPaymentEvent(reference, outcome, signature, fail) {
  if (!equal(signature, sign(reference, outcome))) fail(403, 'Invalid payment signature.');
  return transaction(() => {
    const payment = get('SELECT * FROM payments WHERE reference=?', reference);
    if (!payment) fail(404, 'Payment not found.');
    const booking = payment.booking_id && get('SELECT * FROM bookings WHERE id=?', payment.booking_id);
    if (payment.state !== 'pending') return { state: payment.state };
    const state = booking && booking.expires <= Date.now() ? 'expired' : outcome;
    run('INSERT OR IGNORE INTO payment_events VALUES (?,?,?)', reference + ':' + outcome, payment.id, outcome);
    run('UPDATE payments SET state=? WHERE id=?', state, payment.id);
    const place = booking ? get('SELECT place_id FROM slots WHERE id=?', booking.slot_id) : null;
    if (booking) {
      run('UPDATE bookings SET state=? WHERE id=?', state === 'succeeded' ? 'confirmed' : state, booking.id);
      if (state === 'succeeded') run("INSERT INTO activity(kind,place_id) VALUES ('booking',?)", place.place_id);
    }
    run('INSERT INTO notifications (user_id,message) VALUES (?,?)', payment.user_id, 'Sandbox payment ' + state + '.');
    if (payment.business_id) run(`INSERT INTO notifications (user_id,message)
      SELECT user_id,? FROM members WHERE business_id=? AND user_id<>? AND
        ((? IS NULL AND role='owner') OR (? IS NOT NULL AND (place_id IS NULL OR place_id=?)))`,
      'Sandbox ' + payment.kind + ' payment ' + state + '.',payment.business_id,payment.user_id,
      place?.place_id ?? null,place?.place_id ?? null,place?.place_id ?? null);
    return { state };
  });
}

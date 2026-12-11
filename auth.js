import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const randomToken = () => randomBytes(32).toString('hex');
export const digest = value => createHash('sha256').update(value).digest('hex');
export function equal(first, second) {
  const a = Buffer.from(String(first));
  const b = Buffer.from(String(second));
  return a.length === b.length && timingSafeEqual(a, b);
}
export function passwordHash(password, salt = randomBytes(16).toString('hex')) {
  return salt + ':' + scryptSync(password, salt, 64).toString('hex');
}
export function verifyPassword(password, stored) {
  return equal(passwordHash(password, stored.split(':')[0]), stored);
}
const base32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret() {
  const source = randomBytes(20);
  const bits = Array.from(source, byte => byte.toString(2).padStart(8, '0')).join('');
  return bits.match(/.{5}/g).map(group => base32[parseInt(group, 2)]).join('');
}
export function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const bits = [...secret].map(char => base32.indexOf(char).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g).map(group => parseInt(group, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', key).update(counter).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
export const verifyTotp = (secret, code) => {
  if (typeof secret !== 'string' || !/^[A-Z2-7]{16,128}$/.test(secret) ||
      typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
  const step = Math.floor(Date.now() / 30000);
  return [-1, 0, 1].some(offset => equal(totp(secret, step + offset), code));
};
export function validPassword(value) {
  return typeof value === 'string' && value.length >= 12 && value.length <= 200;
}

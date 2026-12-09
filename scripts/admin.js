import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { get, run, transaction } from '../db.js';
import { newTotpSecret, passwordHash, validPassword } from '../auth.js';

let muted = false;
const output = new Writable({ write(chunk, encoding, done) {
  if (!muted) process.stdout.write(chunk, encoding);
  done();
}});
const cli = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
try {
  if (get("SELECT id FROM users WHERE role='admin'")) throw new Error('A Super Admin already exists.');
  const email = (await cli.question('Super Admin email: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email.');
  const existing = get('SELECT id FROM users WHERE email=?',email);
  if (existing && (await cli.question('Make this existing account the Super Admin? Type yes: ')).trim() !== 'yes') {
    throw new Error('Owner setup canceled.');
  }
  process.stdout.write('Password (12+ characters, hidden): ');
  muted = true;
  const password = await cli.question('');
  muted = false;
  process.stdout.write('\n');
  if (!validPassword(password)) throw new Error('Password must be 12–200 characters.');
  const secret = newTotpSecret();
  const hash = passwordHash(password);
  transaction(() => {
    if (get("SELECT id FROM users WHERE role='admin'")) throw new Error('A Super Admin already exists.');
    if (existing) {
      run("UPDATE users SET password=?,role='admin',status='active',totp=? WHERE id=?",hash,secret,existing.id);
      run('DELETE FROM sessions WHERE user_id=?',existing.id);
    } else {
      run("INSERT INTO users (email,name,password,role,totp) VALUES (?,?,?,'admin',?)", email, 'Roamly Owner',hash,secret);
    }
  });
  console.log('Enter this one-time setup key in an authenticator app as a time-based account:');
  console.log(secret);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  cli.close();
}

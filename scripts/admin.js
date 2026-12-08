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
  process.stdout.write('Password (12+ characters, hidden): ');
  muted = true;
  const password = await cli.question('');
  muted = false;
  process.stdout.write('\n');
  if (!validPassword(password)) throw new Error('Password must be 12–200 characters.');
  const secret = newTotpSecret();
  transaction(() => {
    if (get("SELECT id FROM users WHERE role='admin'")) throw new Error('A Super Admin already exists.');
    run("INSERT INTO users (email,name,password,role,totp) VALUES (?,?,?,'admin',?)", email, 'Roamly Owner', passwordHash(password), secret);
  });
  console.log('Enter this one-time setup key in an authenticator app as a time-based account:');
  console.log(secret);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  cli.close();
}

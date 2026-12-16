import { connect } from '@tidbcloud/serverless';
import { readFileSync } from 'node:fs';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString('hex')}$${Buffer.from(hash).toString('hex')}`;
}

async function main() {
  let input;
  try { input = JSON.parse(readFileSync(0, 'utf8')); }
  catch { throw new Error('PowerShell did not pass the setup input. Run bootstrap-cloud-admin.ps1 again.'); }
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const fullName = typeof input.fullName === 'string' ? input.fullName.trim() : '';
  const dbPassword = input.tidbPassword;
  const adminPassword = input.adminPassword || '';
  const host = process.env.TIDB_HOST;
  const databaseName = process.env.TIDB_DATABASE;
  const username = process.env.TIDB_USERNAME;
  if (!host || !databaseName || !username || !dbPassword) throw new Error('Set TIDB_HOST, TIDB_DATABASE, and TIDB_USERNAME for the intended database, then run the prompt again.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid owner email address.');
  if (fullName.length < 2 || fullName.length > 150) throw new Error('Enter an owner name between 2 and 150 characters.');
  if (adminPassword.length < 12) throw new Error('Admin password must be at least 12 characters. Run the command again and enter a longer password at the second prompt.');

  const db = connect({
    host,
    database: databaseName,
    username,
    password: dbPassword,
  });
  const passwordHash = await hashPassword(adminPassword);
  const existing = await db.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);

  if (existing.length) {
    await db.execute('UPDATE users SET full_name = ?, password_hash = ?, is_admin = 1 WHERE id = ?', [fullName, passwordHash, existing[0].id]);
  } else {
    await db.execute('INSERT INTO users (full_name, email, password_hash, is_admin) VALUES (?, ?, ?, 1)', [fullName, email, passwordHash]);
  }

  console.log('Admin bootstrap completed for the supplied owner account.');
}

main().catch((error) => {
  console.error(`Admin setup failed: ${error.message}`);
  process.exitCode = 1;
});

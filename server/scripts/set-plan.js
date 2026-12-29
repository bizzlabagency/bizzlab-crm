import { loadEnv } from '../dist/config/env.js';
import { connectDatabase, disconnectDatabase } from '../dist/db/mongoose.js';
import { setUserPlan } from '../dist/services/billing.js';
import { createLogger } from '../dist/utils/logger.js';

const args = process.argv.slice(2);
const email = args[0];
const plan = args[1];

if (!email || (plan !== 'free' && plan !== 'pro')) {
  console.error(
    'Pemakaian: npm run admin:set-plan -- <email> <free|pro> [--days=30 | --forever] [--note="..."]',
  );
  process.exit(1);
}

let days = 30;
let forever = false;
let note = '';

for (const arg of args.slice(2)) {
  if (arg === '--forever') {
    forever = true;
  } else if (arg.startsWith('--days=')) {
    const parsed = Number.parseInt(arg.slice('--days='.length), 10);
    if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 3650) {
      console.error('Nilai --days harus bilangan bulat 1 sampai 3650.');
      process.exit(1);
    }
    days = parsed;
  } else if (arg.startsWith('--note=')) {
    note = arg.slice('--note='.length);
  } else {
    console.error(`Argumen tidak dikenal: ${arg}`);
    process.exit(1);
  }
}

const expiresAt =
  plan === 'pro' && !forever
    ? new Date(Date.now() + days * 86_400_000)
    : null;

const env = loadEnv();
const logger = createLogger(env);

await connectDatabase(env, logger);

try {
  const result = await setUserPlan({
    email,
    plan,
    expiresAt,
    source: 'manual_cli',
    note: note || (plan === 'pro' ? (forever ? 'Pro tanpa batas waktu' : `Pro ${days} hari`) : 'Kembali ke Free'),
    actorLabel: 'admin-cli',
  });

  logger.info(
    {
      email: result.email,
      previousPlan: result.previousPlan,
      nextPlan: result.nextPlan,
      planExpiresAt: result.planExpiresAt,
    },
    'Paket akun berhasil diperbarui',
  );
} finally {
  await disconnectDatabase();
}

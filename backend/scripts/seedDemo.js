import { connectDB } from '../src/config/db.js';
import { seedDemoData } from '../src/services/demoSeedService.js';

const shouldReset = process.argv.includes('--reset');

const run = async () => {
  await connectDB();
  const result = await seedDemoData({ reset: shouldReset });
  console.log('\n[DEMO SEED RESULT]');
  console.log(result.message);
  console.log('\nSimulated Hackathon Accounts:');
  for (const acc of result.accounts) {
    console.log(`  - ${acc.role.toUpperCase()}: ${acc.email} / ${acc.password}`);
  }
  process.exit(0);
};

run().catch((err) => {
  console.error('[DEMO SEED FAILED]', err.message);
  process.exit(1);
});

import 'dotenv/config';

// Load .env before any module reads process.env.
const { env } = await import('./config/env.js');
const { createApp } = await import('./app.js');
const { db } = await import('./config/db.js');
const { pruneSafetyRecords } = await import('./models/safetyCasesModel.js');
const { pruneCommunityRecords } = await import('./controllers/communityController.js');

if (env.demoMode) {
  console.log('Starting in DEMO_MODE without a database connection.');
} else {
  try {
    await db.query('SELECT 1 AS ok');
    await pruneSafetyRecords();
    await pruneCommunityRecords();
  } catch (err) {
    console.error('Cannot reach MySQL. Is it running in XAMPP and is backend/.env correct?', err.code || err.message);
    process.exit(1);
  }
}

const retentionTimer = setInterval(() => {
  pruneSafetyRecords().catch((err) => console.error('Safety record retention cleanup failed:', err.code || err.message));
}, 24 * 60 * 60 * 1000);
retentionTimer.unref();
const communityRetentionTimer = setInterval(() => {
  pruneCommunityRecords().catch((err) => console.error('Community retention cleanup failed:', err.code || err.message));
}, 24 * 60 * 60 * 1000);
communityRetentionTimer.unref();

const host = process.env.HOST || process.env.IP;
createApp().listen(env.port, host, () => {
  console.log(`NORA API listening on port ${env.port}`);
});

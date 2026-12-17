import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const { database, ...server } = env.db;
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('DB_NAME may contain only letters, digits and _');

const existingDatabase = process.argv.includes('--existing');
const conn = await mysql.createConnection({
  ...server,
  ...(existingDatabase ? { database } : {}),
  multipleStatements: true,
  charset: 'utf8mb4',
});
try {
  if (!existingDatabase) {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${database}\``);
  }
  for (const file of ['schema.sql', 'seed.sql']) {
    await conn.query(await readFile(new URL(`../database/${file}`, import.meta.url), 'utf8'));
    console.log(`Applied ${file}`);
  }
  const [contactColumn] = await conn.query("SHOW COLUMNS FROM countries LIKE 'sos_contact_number'");
  if (!contactColumn.length) {
    await conn.query('ALTER TABLE countries ADD COLUMN sos_contact_number VARCHAR(20) NULL AFTER emergency_number');
    console.log('Added temporary SOS contact column');
  }
  const [caseColumns] = await conn.query("SHOW COLUMNS FROM emergency_cases");
  const caseColumnNames = new Set(caseColumns.map((column) => column.Field));
  if (!caseColumnNames.has('call_status')) {
    await conn.query("ALTER TABLE emergency_cases ADD COLUMN call_status ENUM('not_opened','dialer_opened') NOT NULL DEFAULT 'not_opened' AFTER status");
  }
  if (!caseColumnNames.has('is_demonstration')) {
    await conn.query('ALTER TABLE emergency_cases ADD COLUMN is_demonstration TINYINT(1) NOT NULL DEFAULT 1 AFTER call_status');
  }
  await conn.query("ALTER TABLE emergency_cases MODIFY emergency_type VARCHAR(40) NOT NULL DEFAULT 'sos_emergency'");
  await conn.query("ALTER TABLE emergency_cases MODIFY priority ENUM('urgent','high','normal') NOT NULL DEFAULT 'high'");

  // The community chat room was added after some databases already had the post/comment report enum.
  await conn.query("ALTER TABLE community_reports MODIFY content_type ENUM('post','comment','message') NOT NULL");
  const [replyColumn] = await conn.query("SHOW COLUMNS FROM community_messages LIKE 'reply_to_id'");
  if (!replyColumn.length) {
    await conn.query(`ALTER TABLE community_messages
      ADD COLUMN reply_to_id BIGINT UNSIGNED NULL AFTER body,
      ADD CONSTRAINT fk_community_message_reply FOREIGN KEY (reply_to_id) REFERENCES community_messages(id) ON DELETE SET NULL`);
  }

  const [activityColumns] = await conn.query("SHOW COLUMNS FROM user_activity_events");
  const activityColumnNames = new Set(activityColumns.map((column) => column.Field));
  await conn.query("ALTER TABLE user_activity_events MODIFY event_type ENUM('sos_activation','guide_category_opened','ai_safety_session_started','fake_call_activated','fake_call_completed') NOT NULL");
  if (!activityColumnNames.has('country_id')) {
    await conn.query('ALTER TABLE user_activity_events ADD COLUMN country_id INT UNSIGNED NULL AFTER event_type');
    await conn.query('ALTER TABLE user_activity_events ADD KEY idx_user_events_country (country_id)');
    await conn.query('ALTER TABLE user_activity_events ADD CONSTRAINT fk_activity_country FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE SET NULL');
  }
} finally {
  await conn.end();
}

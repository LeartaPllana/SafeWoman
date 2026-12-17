import { db } from '../config/db.js';

export const EmergencyCases = {
  async create(countryId, isDemonstration = true, callStatus = 'dialer_opened') {
    await db.query("DELETE FROM emergency_cases WHERE status = 'resolved' AND updated_at < UTC_TIMESTAMP() - INTERVAL 90 DAY");
    const result = await db.query(
      `INSERT INTO emergency_cases (country_id, emergency_type, priority, call_status, is_demonstration, details)
       VALUES (?, 'sos_emergency', 'high', ?, ?, 'sos_activation')`,
      [countryId, callStatus, isDemonstration ? 1 : 0],
    );
    return result.insertId;
  },
  async list(lang) {
    await db.query("DELETE FROM emergency_cases WHERE status = 'resolved' AND updated_at < UTC_TIMESTAMP() - INTERVAL 90 DAY");
    return db.query(
      `SELECT c.id, c.country_id, c.created_at, c.consent_at, c.emergency_type, c.priority, c.status,
              c.call_status, c.is_demonstration,
              c.assigned_organization_id, c.details, country.code AS country_code,
              COALESCE(ct.name, country.code) AS country_name, org.name AS assigned_institution
       FROM emergency_cases c
       JOIN countries country ON country.id = c.country_id
       LEFT JOIN country_translations ct ON ct.country_id = country.id AND ct.lang = ?
       LEFT JOIN organizations org ON org.id = c.assigned_organization_id
       WHERE c.status <> 'resolved' OR c.updated_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
       ORDER BY c.created_at DESC LIMIT 500`,
      [lang],
    );
  },
  async find(id) {
    return (await db.query('SELECT id, country_id, status, priority, assigned_organization_id FROM emergency_cases WHERE id = ?', [id]))[0] || null;
  },
  update(id, { status, priority, assignedOrganizationId }) {
    return db.query(
      `UPDATE emergency_cases SET status = ?, priority = ?, assigned_organization_id = ?,
       updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [status, priority, assignedOrganizationId, id],
    );
  },
};

export const UserActivity = {
  async create(eventType, countryId = null) {
    await db.query('DELETE FROM user_activity_events WHERE created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY');
    const result = await db.query(
      'INSERT INTO user_activity_events (event_type, country_id) VALUES (?, ?)',
      [eventType, countryId],
    );
    return result.insertId;
  },
  async analytics(lang = 'sq') {
    await db.query('DELETE FROM user_activity_events WHERE created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY');
    const [totals] = await db.query(
      `SELECT
         SUM(event_type = 'sos_activation') AS sos_activations,
         SUM(event_type = 'ai_safety_session_started') AS ai_sessions,
         SUM(event_type = 'fake_call_activated') AS fake_call_activations,
         SUM(event_type = 'fake_call_completed') AS fake_call_completions
       FROM user_activity_events WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY`,
    );
    const [cases] = await db.query(
      'SELECT COUNT(*) AS submitted_cases FROM emergency_cases WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY',
    );
    const byCountry = await db.query(
      `SELECT c.code, COALESCE(ct.name, c.code) AS country_name, e.event_type, COUNT(*) AS total
       FROM (
         SELECT CAST(event_type AS CHAR) AS event_type, country_id, created_at FROM user_activity_events
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
         UNION ALL
         SELECT 'sos_case_submitted' AS event_type, country_id, created_at FROM emergency_cases
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
       ) e JOIN countries c ON c.id = e.country_id
       LEFT JOIN country_translations ct ON ct.country_id = c.id AND ct.lang = ?
       WHERE e.created_at >= UTC_TIMESTAMP() - INTERVAL 90 DAY
      GROUP BY c.code, country_name, e.event_type ORDER BY c.code, e.event_type`,
      [lang],
    );
    const daily = await db.query(
      `SELECT DATE(created_at) AS period, event_type, COUNT(*) AS total FROM (
         SELECT CAST(event_type AS CHAR) AS event_type, created_at FROM user_activity_events
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY
         UNION ALL
         SELECT 'sos_case_submitted' AS event_type, created_at FROM emergency_cases
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY
       ) events GROUP BY DATE(created_at), event_type ORDER BY period`,
    );
    const weekly = await db.query(
      `SELECT DATE_SUB(DATE(MIN(created_at)), INTERVAL WEEKDAY(MIN(created_at)) DAY) AS period, event_type, COUNT(*) AS total FROM (
         SELECT CAST(event_type AS CHAR) AS event_type, created_at FROM user_activity_events
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 8 WEEK
         UNION ALL
         SELECT 'sos_case_submitted' AS event_type, created_at FROM emergency_cases
         WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 8 WEEK
       ) events GROUP BY YEARWEEK(created_at, 3), event_type ORDER BY period`,
    );
    return {
      totals: {
        sos_activations: Number(totals.sos_activations || 0),
        ai_sessions: Number(totals.ai_sessions || 0),
        fake_call_activations: Number(totals.fake_call_activations || 0),
        fake_call_completions: Number(totals.fake_call_completions || 0),
        submitted_cases: Number(cases.submitted_cases || 0),
      },
      by_country: byCountry,
      daily,
      weekly,
    };
  },
};

export async function pruneSafetyRecords() {
  await db.query("DELETE FROM emergency_cases WHERE status = 'resolved' AND updated_at < UTC_TIMESTAMP() - INTERVAL 90 DAY");
  await db.query('DELETE FROM user_activity_events WHERE created_at < UTC_TIMESTAMP() - INTERVAL 90 DAY');
}

-- NORA schema (MySQL 8 / MariaDB 10.4+ as shipped with XAMPP).
-- There are intentionally NO tables for app users, locations, trusted contacts,
-- emergency messages or fake-call activity.

CREATE TABLE IF NOT EXISTS admin_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin','editor','reviewer') NOT NULL DEFAULT 'editor',
  status ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_admin_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  admin_id INT UNSIGNED NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_session_admin (admin_id),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS demo_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  expires_at BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Anonymous Community: posts remain private to their author until moderator approval.
CREATE TABLE IF NOT EXISTS community_categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(60) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_community_category_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_posts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  session_hash CHAR(64) NOT NULL,
  pseudonym VARCHAR(60) NOT NULL DEFAULT 'Anonymous Member',
  title VARCHAR(140) NOT NULL,
  body TEXT NOT NULL,
  safety_flag ENUM('none','abuse_or_threat','spam') NOT NULL DEFAULT 'none',
  status ENUM('pending','published','removed','deleted') NOT NULL DEFAULT 'pending',
  moderated_by INT UNSIGNED NULL,
  moderated_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_community_posts_public (status, created_at),
  KEY idx_community_posts_category (category_id, status, created_at),
  KEY idx_community_posts_owner (session_hash, status),
  FOREIGN KEY (category_id) REFERENCES community_categories(id),
  FOREIGN KEY (moderated_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id BIGINT UNSIGNED NOT NULL,
  session_hash CHAR(64) NOT NULL,
  pseudonym VARCHAR(60) NOT NULL DEFAULT 'Anonymous Member',
  body TEXT NOT NULL,
  safety_flag ENUM('none','abuse_or_threat','spam') NOT NULL DEFAULT 'none',
  status ENUM('pending','published','removed','deleted') NOT NULL DEFAULT 'pending',
  moderated_by INT UNSIGNED NULL,
  moderated_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_community_comments_post (post_id, status, created_at),
  KEY idx_community_comments_owner (session_hash, status),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (moderated_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  session_hash CHAR(64) NOT NULL,
  pseudonym VARCHAR(60) NOT NULL DEFAULT 'Anonymous Member',
  body TEXT NOT NULL,
  reply_to_id BIGINT UNSIGNED NULL,
  safety_flag ENUM('none','abuse_or_threat','spam') NOT NULL DEFAULT 'none',
  status ENUM('pending','published','removed','deleted') NOT NULL DEFAULT 'pending',
  moderated_by INT UNSIGNED NULL,
  moderated_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_community_messages_public (status, created_at),
  KEY idx_community_messages_owner (session_hash, status),
  CONSTRAINT fk_community_message_reply FOREIGN KEY (reply_to_id) REFERENCES community_messages(id) ON DELETE SET NULL,
  FOREIGN KEY (moderated_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_reactions (
  post_id BIGINT UNSIGNED NOT NULL,
  session_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (post_id, session_hash),
  KEY idx_community_reactions_created (created_at),
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  content_type ENUM('post','comment','message') NOT NULL,
  content_id BIGINT UNSIGNED NOT NULL,
  reporter_hash CHAR(64) NOT NULL,
  reason ENUM('personal_information','abuse','dangerous_advice','spam','other') NOT NULL,
  status ENUM('new','resolved','dismissed') NOT NULL DEFAULT 'new',
  resolved_by INT UNSIGNED NULL,
  resolved_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_community_reporter_content (content_type, content_id, reporter_hash),
  KEY idx_community_reports_status (status, created_at),
  KEY idx_community_reports_content (content_type, content_id),
  FOREIGN KEY (resolved_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS community_moderation_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_id INT UNSIGNED NOT NULL,
  action VARCHAR(40) NOT NULL,
  entity_type VARCHAR(20) NULL,
  entity_id BIGINT UNSIGNED NULL,
  session_hash CHAR(64) NULL,
  restriction_expires_at TIMESTAMP NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_community_mod_action (action, created_at),
  KEY idx_community_mod_session (session_hash, action, restriction_expires_at),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO community_categories (slug, sort_order) VALUES
  ('personal_experiences',1),('domestic_violence',2),('relationship_support',3),
  ('online_harassment',4),('emotional_support',5),('safety_advice',6),
  ('recovery_healing',7),('positive_stories',8),('general_discussion',9);

CREATE TABLE IF NOT EXISTS languages (
  code VARCHAR(8) NOT NULL PRIMARY KEY,
  name VARCHAR(60) NOT NULL,
  is_ui TINYINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS countries (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code CHAR(2) NOT NULL,
  emergency_number VARCHAR(20) NULL,
  sos_contact_number VARCHAR(20) NULL,
  emergency_source_url VARCHAR(500) NULL,
  emergency_verified_at TIMESTAMP NULL DEFAULT NULL,
  emergency_verified_by INT UNSIGNED NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_country_code (code),
  FOREIGN KEY (emergency_verified_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS country_translations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  country_id INT UNSIGNED NOT NULL,
  lang VARCHAR(8) NOT NULL,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_country_lang (country_id, lang),
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE,
  FOREIGN KEY (lang) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(60) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_category_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS category_translations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  lang VARCHAR(8) NOT NULL,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_category_lang (category_id, lang),
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  FOREIGN KEY (lang) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS organizations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  country_id INT UNSIGNED NOT NULL,
  name VARCHAR(200) NOT NULL,
  phone VARCHAR(40) NULL,
  email VARCHAR(190) NULL,
  website VARCHAR(500) NULL,
  address VARCHAR(300) NULL,
  source_url VARCHAR(500) NULL,
  status ENUM('pending','verified','needs_review','archived') NOT NULL DEFAULT 'pending',
  is_published TINYINT NOT NULL DEFAULT 0,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  last_reviewed_at TIMESTAMP NULL DEFAULT NULL,
  reviewed_by INT UNSIGNED NULL,
  internal_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_org_public (status, is_published),
  KEY idx_org_country (country_id),
  KEY idx_org_name (name),
  FOREIGN KEY (country_id) REFERENCES countries(id),
  FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS organization_translations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  lang VARCHAR(8) NOT NULL,
  description TEXT NULL,
  access_instructions TEXT NULL,
  opening_hours VARCHAR(300) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_org_lang (organization_id, lang),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (lang) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS organization_categories (
  organization_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (organization_id, category_id),
  KEY idx_oc_category (category_id),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS organization_languages (
  organization_id INT UNSIGNED NOT NULL,
  language_code VARCHAR(8) NOT NULL,
  PRIMARY KEY (organization_id, language_code),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (language_code) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS support_services (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  status ENUM('draft','published') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_service_org (organization_id, status),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS support_service_translations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  service_id INT UNSIGNED NOT NULL,
  lang VARCHAR(8) NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_service_lang (service_id, lang),
  FOREIGN KEY (service_id) REFERENCES support_services(id) ON DELETE CASCADE,
  FOREIGN KEY (lang) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS safety_resources (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  country_id INT UNSIGNED NULL,
  source_url VARCHAR(500) NULL,
  status ENUM('pending','verified','needs_review','archived') NOT NULL DEFAULT 'pending',
  is_published TINYINT NOT NULL DEFAULT 0,
  verified_at TIMESTAMP NULL DEFAULT NULL,
  last_reviewed_at TIMESTAMP NULL DEFAULT NULL,
  reviewed_by INT UNSIGNED NULL,
  internal_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_res_public (status, is_published),
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (country_id) REFERENCES countries(id),
  FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS safety_resource_translations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  resource_id INT UNSIGNED NOT NULL,
  lang VARCHAR(8) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_resource_lang (resource_id, lang),
  FOREIGN KEY (resource_id) REFERENCES safety_resources(id) ON DELETE CASCADE,
  FOREIGN KEY (lang) REFERENCES languages(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS verification_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  organization_id INT UNSIGNED NULL,
  resource_id INT UNSIGNED NULL,
  admin_id INT UNSIGNED NULL,
  from_status VARCHAR(20) NOT NULL,
  to_status VARCHAR(20) NOT NULL,
  notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_vlog_org (organization_id),
  KEY idx_vlog_res (resource_id),
  FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  FOREIGN KEY (resource_id) REFERENCES safety_resources(id) ON DELETE CASCADE,
  FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  admin_id INT UNSIGNED NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_activity_time (created_at),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key VARCHAR(60) NOT NULL PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Consent-only SOS reports. No user, contact, message, or location data is stored.
CREATE TABLE IF NOT EXISTS emergency_cases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  country_id INT UNSIGNED NOT NULL,
  emergency_type VARCHAR(40) NOT NULL DEFAULT 'sos_emergency',
  priority ENUM('urgent','high','normal') NOT NULL DEFAULT 'high',
  status ENUM('new','pending','in_progress','resolved') NOT NULL DEFAULT 'new',
  call_status ENUM('not_opened','dialer_opened') NOT NULL DEFAULT 'not_opened',
  is_demonstration TINYINT(1) NOT NULL DEFAULT 1,
  assigned_organization_id INT UNSIGNED NULL,
  details VARCHAR(300) NOT NULL DEFAULT 'sos_activation',
  consent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_cases_status_created (status, created_at),
  KEY idx_cases_country (country_id),
  FOREIGN KEY (country_id) REFERENCES countries(id),
  FOREIGN KEY (assigned_organization_id) REFERENCES organizations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Opt-in, anonymous event names and timestamps only; no IP, user ID, or event details.
CREATE TABLE IF NOT EXISTS user_activity_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  event_type ENUM('sos_activation','guide_category_opened','ai_safety_session_started','fake_call_activated','fake_call_completed') NOT NULL,
  country_id INT UNSIGNED NULL,
  consent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_events_created (created_at),
  KEY idx_user_events_country (country_id),
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Only the user-reviewed, explicitly consented summary is persisted here.
-- Raw AI conversations and chat histories are never stored by NORA.
CREATE TABLE IF NOT EXISTS ai_safety_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  category ENUM('domestic_violence','physical_assault','sexual_harassment','stalking','online_harassment','threats','unsafe_public_situation','emergency_situation','other') NOT NULL DEFAULT 'other',
  summary TEXT NOT NULL,
  country_id INT UNSIGNED NULL,
  priority ENUM('urgent','high','normal') NOT NULL DEFAULT 'normal',
  status ENUM('new','pending','in_progress','resolved') NOT NULL DEFAULT 'new',
  reporter_type ENUM('anonymous','identified') NOT NULL DEFAULT 'anonymous',
  contact_name VARCHAR(120) NULL,
  contact_email VARCHAR(190) NULL,
  contact_phone VARCHAR(40) NULL,
  consent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_ai_reports_status_created (status, created_at),
  KEY idx_ai_reports_category (category),
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


CREATE TABLE IF NOT EXISTS shared_locations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  latitude DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_shared_locations_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

import express, { Router } from 'express';
import * as auth from '../controllers/authController.js';
import * as orgs from '../controllers/organizationController.js';
import * as services from '../controllers/serviceController.js';
import * as resources from '../controllers/resourceController.js';
import * as verification from '../controllers/verificationController.js';
import * as translations from '../controllers/translationController.js';
import * as catalog from '../controllers/catalogController.js';
import * as admin from '../controllers/adminController.js';
import * as safetyCases from '../controllers/safetyCasesController.js';
import * as safetyAssistant from '../controllers/safetyAssistantController.js';
import * as aiReports from '../controllers/aiReportController.js';
import * as aiAudio from '../controllers/aiAudioController.js';
import { requireAuth, requireRole, optionalAdminScope } from '../middleware/auth.js';
import { emergencyCaseLimiter, loginLimiter, userActivityLimiter, safetyAssistantLimiter, aiAudioLimiter } from '../middleware/security.js';
import { handle } from '../utils/errors.js';

const router = Router();
const read = (path, fn) => router.get(path, optionalAdminScope, handle(fn)); // public + ?scope=admin
const staff = (method, path, roles, fn) =>
  router[method](path, requireAuth, ...(roles ? [requireRole(...roles)] : []), handle(fn));

router.get('/health', (_req, res) => res.json({ ok: true }));
router.post('/emergency-cases', emergencyCaseLimiter, handle(safetyCases.createEmergencyCase));
staff('get', '/emergency-cases', ['reviewer'], safetyCases.listEmergencyCases);
staff('put', '/emergency-cases/:id', ['reviewer'], safetyCases.updateEmergencyCase);
router.post('/user-activity', userActivityLimiter, handle(safetyCases.createUserActivity));
staff('get', '/user-activity', ['reviewer'], safetyCases.getActivityAnalytics);
router.post('/safety-assistant', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/chat', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/summarize', safetyAssistantLimiter, handle(safetyAssistant.summarize));
router.post('/ai/reports', emergencyCaseLimiter, handle(aiReports.create));
staff('get', '/admin/ai-reports', ['reviewer'], aiReports.list);
staff('get', '/admin/ai-reports/:id', ['reviewer'], aiReports.get);
staff('patch', '/admin/ai-reports/:id/status', ['reviewer'], aiReports.updateStatus);
router.post('/ai/fake-call', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/text-to-speech', aiAudioLimiter, handle(aiAudio.textToSpeech));
router.post('/ai/speech-to-text', aiAudioLimiter, express.raw({ type: ['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg'], limit: '8mb' }), handle(aiAudio.speechToText));

router.post('/auth/login', loginLimiter, handle(auth.login));
router.post('/auth/logout', handle(auth.logout));
staff('get', '/auth/me', null, auth.me);
staff('put', '/auth/password', null, auth.changePassword);

read('/organizations', orgs.list);
read('/organizations/:id', orgs.get);
staff('post', '/organizations', ['editor'], orgs.create);
staff('put', '/organizations/:id', ['editor'], orgs.update);
staff('delete', '/organizations/:id', ['editor', 'reviewer'], orgs.archive);

read('/services', services.list);
staff('post', '/services', ['editor'], services.create);
staff('put', '/services/:id', ['editor'], services.update);
staff('delete', '/services/:id', ['editor'], services.remove);

read('/countries', catalog.listCountries);
staff('post', '/countries', ['editor'], catalog.createCountry);
staff('put', '/countries/:id', ['editor'], catalog.updateCountry);
staff('post', '/countries/:id/verify-emergency', ['reviewer'], catalog.verifyEmergencyNumber);

read('/categories', catalog.listCategories);
staff('post', '/categories', ['editor'], catalog.saveCategory);
staff('put', '/categories/:id', ['editor'], catalog.saveCategory);
router.get('/languages', handle(catalog.listLanguages));
router.get('/summary', handle(catalog.publicSummary));

read('/resources', resources.list);
read('/resources/:id', resources.get);
staff('post', '/resources', ['editor'], resources.create);
staff('put', '/resources/:id', ['editor'], resources.update);
staff('delete', '/resources/:id', ['editor', 'reviewer'], resources.archive);

staff('get', '/verification', null, verification.list);
staff('post', '/verification', ['reviewer'], verification.create);
staff('post', '/verification/publish', ['reviewer'], verification.publish);
staff('put', '/verification/:id', ['reviewer'], verification.updateNote);

staff('get', '/translations', null, translations.list);
staff('post', '/translations', ['editor'], translations.create);
staff('put', '/translations/:id', ['editor'], translations.update);

staff('get', '/stats', null, admin.stats);
staff('get', '/admin-users', [], admin.listAdmins);
staff('post', '/admin-users', [], admin.createAdmin);
staff('put', '/admin-users/:id', [], admin.updateAdmin);
staff('get', '/settings', null, admin.getSettings);
staff('put', '/settings', [], admin.updateSettings);

export default router;

import express, { Router } from 'express';
import { env } from '../config/env.js';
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
import * as community from '../controllers/communityController.js';
import * as demo from '../controllers/demoController.js';
import { requireAuth, requireRole, optionalAdminScope } from '../middleware/auth.js';
import { emergencyCaseLimiter, locationShareLimiter, loginLimiter, userActivityLimiter, safetyAssistantLimiter, aiAudioLimiter, communityReadLimiter, communityWriteLimiter } from '../middleware/security.js';
import { handle } from '../utils/errors.js';

const router = Router();
const read = (path, fn) => router.get(path, optionalAdminScope, handle(fn)); // public + ?scope=admin
const staff = (method, path, roles, fn) =>
  router[method](path, requireAuth, ...(roles ? [requireRole(...roles)] : []), handle(fn));

router.get('/health', (_req, res) => res.json({ ok: true }));
router.post('/shared-locations', locationShareLimiter, demo.captureDemo, handle(safetyCases.createSharedLocation));
staff('get', '/admin/shared-locations', ['reviewer'], safetyCases.listSharedLocations);
router.post('/emergency-cases', emergencyCaseLimiter, demo.captureDemo, handle(safetyCases.createEmergencyCase));
staff('get', '/emergency-cases', ['reviewer'], safetyCases.listEmergencyCases);
staff('put', '/emergency-cases/:id', ['reviewer'], safetyCases.updateEmergencyCase);
router.post('/user-activity', userActivityLimiter, handle(safetyCases.createUserActivity));
staff('get', '/user-activity', ['reviewer'], safetyCases.getActivityAnalytics);
router.get('/ai/config', (_req, res) => res.json({ data: { cloud: !env.demoMode && Boolean(env.groqApiKey), demo: env.demoMode } }));
router.post('/safety-assistant', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/chat', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/summarize', safetyAssistantLimiter, handle(safetyAssistant.summarize));
router.post('/ai/reports', emergencyCaseLimiter, demo.captureDemo, handle(aiReports.create));
staff('get', '/admin/ai-reports', ['reviewer'], aiReports.list);
staff('get', '/admin/ai-reports/:id', ['reviewer'], aiReports.get);
staff('patch', '/admin/ai-reports/:id/status', ['reviewer'], aiReports.updateStatus);
router.post('/ai/fake-call', safetyAssistantLimiter, handle(safetyAssistant.reply));
router.post('/ai/text-to-speech', aiAudioLimiter, handle(aiAudio.textToSpeech));
router.post('/ai/speech-to-text', aiAudioLimiter, express.raw({ type: ['audio/webm', 'audio/mp4', 'audio/wav', 'audio/mpeg'], limit: '8mb' }), handle(aiAudio.speechToText));

router.get('/community/session', communityReadLimiter, community.communitySession, handle(community.getSession));
router.get('/community/categories', communityReadLimiter, community.communitySession, handle(community.listCategories));
router.get('/community/posts', communityReadLimiter, community.communitySession, handle(community.listPosts));
router.post('/community/posts', communityWriteLimiter, demo.captureDemo, community.communitySession, handle(community.createPost));
router.put('/community/posts/:id', communityWriteLimiter, community.communitySession, handle(community.updatePost));
router.delete('/community/posts/:id', communityWriteLimiter, community.communitySession, handle(community.deletePost));
router.get('/community/posts/:id/comments', communityReadLimiter, community.communitySession, handle(community.listComments));
router.post('/community/posts/:id/comments', communityWriteLimiter, community.communitySession, handle(community.createComment));
router.post('/community/posts/:id/reaction', communityWriteLimiter, community.communitySession, handle(community.toggleReaction));
router.get('/community/chat/messages', communityReadLimiter, community.communitySession, handle(community.listChatMessages));
router.post('/community/chat/messages', communityWriteLimiter, community.communitySession, handle(community.sendChatMessage));
router.delete('/community/chat/messages/:id', communityWriteLimiter, community.communitySession, handle(community.deleteChatMessage));
router.post('/community/reports', communityWriteLimiter, community.communitySession, handle(community.reportContent));
router.delete('/community/comments/:id', communityWriteLimiter, community.communitySession, handle(community.deleteComment));
staff('get', '/admin/community/stats', ['reviewer'], community.stats);
staff('get', '/admin/community/posts', ['reviewer'], community.adminPosts);
staff('get', '/admin/community/comments', ['reviewer'], community.adminComments);
staff('get', '/admin/community/messages', ['reviewer'], community.adminMessages);
staff('get', '/admin/community/reports', ['reviewer'], community.adminReports);
staff('patch', '/admin/community/reports/:id', ['reviewer'], community.resolveReport);
staff('patch', '/admin/community/:type/:id/moderation', ['reviewer'], community.moderateContent);
staff('patch', '/admin/community/:type/:id/restrict', ['reviewer'], community.restrictSession);
staff('get', '/admin/community/categories', ['reviewer'], community.listAdminCategories);
staff('patch', '/admin/community/categories/:id', ['reviewer'], community.updateCategory);

router.post('/auth/login', loginLimiter, handle(auth.login));
router.post('/auth/logout', handle(auth.logout));
staff('get', '/auth/me', null, auth.me);
staff('put', '/auth/password', null, auth.changePassword);
router.post('/demo/session', handle(demo.start));
router.get('/demo/session', handle(demo.me));
router.post('/demo/reset', handle(demo.reset));
router.post('/demo/logout', handle(demo.logout));
router.get('/demo/stats', handle(demo.stats));
  router.get('/demo/sections', handle(demo.sections));
  router.patch('/demo/community/:id', handle(demo.communityAction));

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

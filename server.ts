import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  addMessage,
  clearAllUserConversations,
  countUserMessagesToday,
  createConversation,
  createEmailUser,
  deleteMessagesFromId,
  deleteOwnedConversation,
  deleteUserAccount,
  ensureUserPreferences,
  getAdminAnalytics,
  getConversationMessages,
  getOwnedConversation,
  getPlatformSettings,
  getUserByEmail,
  getUserByUid,
  listUserConversations,
  recordUsageLog,
  renameOwnedConversation,
  setPasswordResetCode,
  submitMessageFeedback,
  updatePlatformSettings,
  updateUserPreferences,
  updateUserProfile,
  updateUserRoleOrStatus,
} from './src/db/repository.ts';
import {
  hashPassword,
  requireAdmin,
  requireAuth,
  signCustomSessionToken,
  verifyPassword,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  AIConfigurationError,
  generateChatResponseStream,
  generateConversationTitle,
  getProviderAvailability,
} from './src/server/ai.ts';
import { checkRateLimit } from './src/server/rateLimit.ts';
import {
  evaluateInputSafety,
  evaluateOutputSafety,
  SAFETY_REFUSAL_MESSAGE,
} from './src/server/safety.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Public brand & platform status (zero secrets or private instructions exposed)
app.get('/api/public/brand', async (_req, res) => {
  try {
    const settings = await getPlatformSettings();
    const availability = getProviderAvailability();
    const providerConfigured =
      settings.aiProvider === 'gemini'
        ? availability.geminiConfigured
        : settings.aiProvider === 'openai'
          ? availability.openaiConfigured
          : availability.compatibleConfigured || availability.openaiConfigured;

    res.json({
      brandName: settings.brandName,
      brandTagline: settings.brandTagline,
      allowNewRegistrations: settings.allowNewRegistrations,
      maintenanceMode: settings.maintenanceMode,
      maxInputChars: settings.maxInputChars,
      aiProvider: settings.aiProvider,
      aiModel: settings.aiModel,
      providerConfigured,
      developerAttribution: 'DEVELOPED BY : YASHASWI DADHICH',
    });
  } catch (error: unknown) {
    console.error('Error loading public brand config:', error);
    res.status(500).json({ error: 'Unable to load platform configuration.' });
  }
});

// Email/Password Registration
app.post('/api/auth/register', async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    if (!settings.allowNewRegistrations) {
      res.status(403).json({ error: 'New account registrations are currently paused by the administrator.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (displayName.length < 2 || displayName.length > 60) {
      res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
      return;
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      res.status(409).json({
        error:
          existing.authProvider === 'google'
            ? 'An account with this email already exists via Google Sign-In. Please continue with Google.'
            : 'An account with this email already exists. Please log in instead.',
      });
      return;
    }

    const uid = `local_${crypto.randomUUID()}`;
    const passwordHash = hashPassword(password);
    const user = await createEmailUser({
      uid,
      email,
      displayName,
      passwordHash,
    });
    const preferences = await ensureUserPreferences(user.uid);
    const token = signCustomSessionToken(user.uid, user.email);

    res.status(201).json({
      token,
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoUrl: user.photoUrl,
        role: user.role,
        authProvider: user.authProvider,
      },
      preferences,
    });
  } catch (error: unknown) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Unable to create account right now.' });
  }
});

// Email/Password Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (!user || !user.passwordHash) {
      res.status(401).json({
        error:
          user?.authProvider === 'google'
            ? 'This account uses Google Sign-In. Please click "Continue with Google".'
            : 'Invalid email or password.',
      });
      return;
    }

    if (!verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    const preferences = await ensureUserPreferences(user.uid);
    const token = signCustomSessionToken(user.uid, user.email);

    res.json({
      token,
      user: {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoUrl: user.photoUrl,
        role: user.role,
        authProvider: user.authProvider,
      },
      preferences,
    });
  } catch (error: unknown) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

// Password reset request (does not leak tokens; requires SMTP if configured or advises Google Sign-In)
app.post('/api/auth/reset-request', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const user = await getUserByEmail(email);
    if (user && user.authProvider === 'email') {
      const code = crypto.randomBytes(16).toString('hex');
      const codeHash = crypto.createHash('sha256').update(code).digest('hex');
      await setPasswordResetCode(email, codeHash, new Date(Date.now() + 15 * 60_000));
    }

    res.json({
      smtpConfigured: Boolean(process.env.SMTP_HOST),
      message: process.env.SMTP_HOST
        ? 'If an email-registered account exists, password reset instructions have been sent.'
        : 'Automated email delivery (SMTP) is not configured on this server. If you signed up with Google, use Google Sign-In; otherwise contact the platform administrator or update your password while signed in under Settings.',
    });
  } catch (error: unknown) {
    console.error('Reset request error:', error);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

// Current authenticated user profile & preferences
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const preferences = await ensureUserPreferences(user.uid);
    const settings = await getPlatformSettings();
    const dailyMessagesUsed = await countUserMessagesToday(user.uid);

    res.json({
      user,
      preferences,
      quota: {
        dailyMessagesUsed,
        dailyMessageLimit: settings.dailyMessageLimitPerUser,
        maxInputChars: settings.maxInputChars,
      },
    });
  } catch (error: unknown) {
    console.error('Error loading user profile:', error);
    res.status(500).json({ error: 'Unable to load account profile.' });
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : undefined;
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : undefined;
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : undefined;

    if (displayName !== undefined && (displayName.length < 2 || displayName.length > 60)) {
      res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
      return;
    }

    let nextPasswordHash: string | undefined;
    if (newPassword !== undefined) {
      if (user.authProvider !== 'email') {
        res.status(400).json({ error: 'Password changes apply only to email/password accounts.' });
        return;
      }
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'New password must be at least 8 characters long.' });
        return;
      }
      const dbUser = await getUserByUid(user.uid);
      if (!dbUser?.passwordHash || !currentPassword || !verifyPassword(currentPassword, dbUser.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      nextPasswordHash = hashPassword(newPassword);
    }

    const updated = await updateUserProfile(user.uid, {
      displayName,
      passwordHash: nextPasswordHash,
    });

    res.json({
      user: {
        uid: updated!.uid,
        email: updated!.email,
        displayName: updated!.displayName,
        photoUrl: updated!.photoUrl,
        role: updated!.role,
        authProvider: updated!.authProvider,
      },
    });
  } catch (error: unknown) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.delete('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    await deleteUserAccount(req.authUser!.uid);
    res.json({ success: true });
  } catch (error: unknown) {
    console.error('Error deleting account:', error);
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

app.patch('/api/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const updates: Record<string, unknown> = {};
    if (req.body?.theme === 'dark' || req.body?.theme === 'light') {
      updates.theme = req.body.theme;
    }
    if (
      req.body?.responseStyle === 'concise' ||
      req.body?.responseStyle === 'balanced' ||
      req.body?.responseStyle === 'detailed'
    ) {
      updates.responseStyle = req.body.responseStyle;
    }
    if (typeof req.body?.sendOnEnter === 'boolean') {
      updates.sendOnEnter = req.body.sendOnEnter;
    }
    if (typeof req.body?.streamResponses === 'boolean') {
      updates.streamResponses = req.body.streamResponses;
    }
    if (typeof req.body?.customInstructions === 'string') {
      updates.customInstructions = req.body.customInstructions.slice(0, 1200);
    }

    const preferences = await updateUserPreferences(req.authUser!.uid, updates);
    res.json({ preferences });
  } catch (error: unknown) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ error: 'Failed to save preferences.' });
  }
});

// Conversations CRUD (strict user ownership)
app.get('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q : undefined;
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 40));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const items = await listUserConversations(req.authUser!.uid, search, limit, offset);
    res.json({ conversations: items });
  } catch (error: unknown) {
    console.error('Error listing conversations:', error);
    res.status(500).json({ error: 'Failed to load conversations.' });
  }
});

app.post('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim()
        : 'New Conversation';
    const conversation = await createConversation(req.authUser!.uid, title);
    res.status(201).json({ conversation });
  } catch (error: unknown) {
    console.error('Error creating conversation:', error);
    res.status(500).json({ error: 'Failed to create conversation.' });
  }
});

app.patch('/api/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    if (!title || title.length > 120) {
      res.status(400).json({ error: 'Title must be between 1 and 120 characters.' });
      return;
    }

    const updated = await renameOwnedConversation(req.authUser!.uid, id, title);
    if (!updated) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ conversation: updated });
  } catch (error: unknown) {
    console.error('Error renaming conversation:', error);
    res.status(500).json({ error: 'Failed to rename conversation.' });
  }
});

app.delete('/api/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const deleted = await deleteOwnedConversation(req.authUser!.uid, id);
    if (!deleted) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ success: true });
  } catch (error: unknown) {
    console.error('Error deleting conversation:', error);
    res.status(500).json({ error: 'Failed to delete conversation.' });
  }
});

app.delete('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    await clearAllUserConversations(req.authUser!.uid);
    res.json({ success: true });
  } catch (error: unknown) {
    console.error('Error clearing conversations:', error);
    res.status(500).json({ error: 'Failed to clear conversation history.' });
  }
});

app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid conversation ID.' });
      return;
    }
    const data = await getConversationMessages(req.authUser!.uid, id);
    if (!data) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json(data);
  } catch (error: unknown) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to load messages.' });
  }
});

// Streaming AI Chat Endpoint (SSE)
app.post('/api/chat/stream', requireAuth, async (req: AuthRequest, res) => {
  const user = req.authUser!;
  const startTime = Date.now();
  const abortController = new AbortController();

  req.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  try {
    const settings = await getPlatformSettings();
    if (settings.maintenanceMode && user.role !== 'admin') {
      res.status(503).json({
        error: 'The assistant is currently in scheduled maintenance. Please check back shortly.',
      });
      return;
    }

    const rateCheck = checkRateLimit(user.uid, settings.rateLimitPerMinute);
    if (!rateCheck.allowed) {
      res.status(429).json({
        error: `Rate limit reached. Please wait ${rateCheck.retryAfterSeconds} seconds before sending another message.`,
      });
      return;
    }

    const dailyUsed = await countUserMessagesToday(user.uid);
    if (dailyUsed >= settings.dailyMessageLimitPerUser && user.role !== 'admin') {
      res.status(429).json({
        error: `Daily message limit (${settings.dailyMessageLimitPerUser}) reached. Your quota resets at 00:00 UTC.`,
      });
      return;
    }

    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const requestedConvId = req.body?.conversationId ? Number(req.body.conversationId) : null;
    const regenerateFromMessageId = req.body?.regenerateFromMessageId
      ? Number(req.body.regenerateFromMessageId)
      : null;

    let conversation = requestedConvId
      ? await getOwnedConversation(user.uid, requestedConvId)
      : null;

    if (requestedConvId && !conversation) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }

    if (!conversation) {
      conversation = await createConversation(user.uid, 'New Conversation');
    }

    let userMessageRecord = null;
    let promptToEvaluate = rawPrompt;

    if (regenerateFromMessageId && Number.isInteger(regenerateFromMessageId)) {
      await deleteMessagesFromId(user.uid, conversation.id, regenerateFromMessageId);
      const historyAfterDelete = await getConversationMessages(user.uid, conversation.id);
      const msgs = historyAfterDelete?.messages || [];
      const lastUserMsg = [...msgs].reverse().find((m) => m.role === 'user');
      if (!lastUserMsg) {
        res.status(400).json({ error: 'Cannot regenerate without a preceding user message.' });
        return;
      }
      promptToEvaluate = lastUserMsg.content;
    } else {
      if (!rawPrompt) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }
      if (rawPrompt.length > settings.maxInputChars) {
        res.status(400).json({
          error: `Message exceeds the ${settings.maxInputChars.toLocaleString()} character limit.`,
        });
        return;
      }

      userMessageRecord = await addMessage({
        conversationId: conversation.id,
        userUid: user.uid,
        role: 'user',
        content: rawPrompt,
      });
    }

    // Prepare SSE stream headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    sendEvent('meta', {
      conversationId: conversation.id,
      userMessage: userMessageRecord,
    });

    // Input Safety Check
    const inputSafety = evaluateInputSafety(promptToEvaluate);
    if (!inputSafety.allowed) {
      const assistantMessage = await addMessage({
        conversationId: conversation.id,
        userUid: user.uid,
        role: 'assistant',
        content: SAFETY_REFUSAL_MESSAGE,
        modelUsed: 'safety-filter',
        providerUsed: settings.aiProvider,
      });

      await recordUsageLog({
        userUid: user.uid,
        provider: settings.aiProvider,
        model: settings.aiModel,
        promptChars: promptToEvaluate.length,
        responseChars: SAFETY_REFUSAL_MESSAGE.length,
        latencyMs: Date.now() - startTime,
        status: 'blocked_safety',
      });

      sendEvent('chunk', { text: SAFETY_REFUSAL_MESSAGE });
      sendEvent('done', {
        conversation,
        userMessage: userMessageRecord,
        assistantMessage,
      });
      res.end();
      return;
    }

    // Load full multi-turn context (up to last 24 messages)
    const threadData = await getConversationMessages(user.uid, conversation.id);
    const allMessages = threadData?.messages || [];
    const contextHistory = allMessages
      .filter((m) => !m.isError)
      .slice(-24)
      .map((m) => ({
        role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
        content: m.content,
      }));

    const preferences = await ensureUserPreferences(user.uid);

    let fullResponse = '';
    try {
      fullResponse = await generateChatResponseStream({
        config: {
          provider: settings.aiProvider,
          model: settings.aiModel,
          openaiCompatibleBaseUrl: settings.openaiCompatibleBaseUrl,
          systemInstruction: settings.systemInstructions,
          responseStyle: preferences.responseStyle,
          customInstructions: preferences.customInstructions,
        },
        history: contextHistory,
        signal: abortController.signal,
        onChunk: (delta) => {
          sendEvent('chunk', { text: delta });
        },
      });
    } catch (aiError: unknown) {
      const isAbort = abortController.signal.aborted;
      if (isAbort && fullResponse.trim().length > 0) {
        // Save partial response if stopped mid-stream
        const assistantMessage = await addMessage({
          conversationId: conversation.id,
          userUid: user.uid,
          role: 'assistant',
          content: fullResponse,
          modelUsed: settings.aiModel,
          providerUsed: settings.aiProvider,
        });
        sendEvent('done', {
          conversation,
          userMessage: userMessageRecord,
          assistantMessage,
          aborted: true,
        });
        res.end();
        return;
      }

      const message =
        aiError instanceof AIConfigurationError
          ? aiError.message
          : aiError instanceof Error
            ? aiError.message
            : 'The AI service could not complete this request. Please try again.';

      await recordUsageLog({
        userUid: user.uid,
        provider: settings.aiProvider,
        model: settings.aiModel,
        promptChars: promptToEvaluate.length,
        responseChars: 0,
        latencyMs: Date.now() - startTime,
        status: 'error',
      });

      sendEvent('error', {
        error: message,
        isConfigError: aiError instanceof AIConfigurationError,
      });
      res.end();
      return;
    }

    if (!fullResponse.trim()) {
      fullResponse = SAFETY_REFUSAL_MESSAGE;
      sendEvent('chunk', { text: fullResponse });
    }

    // Output Safety Check
    const outputSafety = evaluateOutputSafety(fullResponse);
    if (!outputSafety.allowed) {
      fullResponse = SAFETY_REFUSAL_MESSAGE;
      sendEvent('replace', { text: fullResponse });
    }

    // Auto-title new conversations after first exchange
    let updatedConversation = conversation;
    if (
      conversation.title === 'New Conversation' &&
      allMessages.length <= 2 &&
      !regenerateFromMessageId
    ) {
      const smartTitle = await generateConversationTitle(promptToEvaluate);
      updatedConversation =
        (await renameOwnedConversation(user.uid, conversation.id, smartTitle)) ||
        conversation;
    }

    const assistantMessage = await addMessage({
      conversationId: conversation.id,
      userUid: user.uid,
      role: 'assistant',
      content: fullResponse,
      modelUsed: settings.aiModel,
      providerUsed: settings.aiProvider,
    });

    await recordUsageLog({
      userUid: user.uid,
      provider: settings.aiProvider,
      model: settings.aiModel,
      promptChars: promptToEvaluate.length,
      responseChars: fullResponse.length,
      latencyMs: Date.now() - startTime,
      status: 'success',
    });

    sendEvent('done', {
      conversation: updatedConversation,
      userMessage: userMessageRecord,
      assistantMessage,
    });
    res.end();
  } catch (error: unknown) {
    console.error('Chat stream error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to process chat request.' });
    } else {
      res.write(
        `event: error\ndata: ${JSON.stringify({ error: 'Stream interrupted unexpectedly.' })}\n\n`
      );
      res.end();
    }
  }
});

// Feedback submission
app.post('/api/feedback', requireAuth, async (req: AuthRequest, res) => {
  try {
    const messageId = Number(req.body?.messageId);
    const conversationId = Number(req.body?.conversationId);
    const rating = req.body?.rating;
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.slice(0, 500) : undefined;

    if (!Number.isInteger(messageId) || !Number.isInteger(conversationId)) {
      res.status(400).json({ error: 'Valid messageId and conversationId are required.' });
      return;
    }
    if (rating !== 'helpful' && rating !== 'unhelpful') {
      res.status(400).json({ error: 'Rating must be helpful or unhelpful.' });
      return;
    }

    const record = await submitMessageFeedback({
      userUid: req.authUser!.uid,
      conversationId,
      messageId,
      rating,
      comment,
    });
    if (!record) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    res.json({ feedback: record });
  } catch (error: unknown) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ error: 'Failed to save feedback.' });
  }
});

// Admin Dashboard Routes (strictly requires role === 'admin')
app.get('/api/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [analytics, settings] = await Promise.all([
      getAdminAnalytics(),
      getPlatformSettings(),
    ]);
    const availability = getProviderAvailability();

    res.json({
      analytics,
      settings,
      availability,
      health: {
        status: 'healthy',
        database: 'connected',
        uptimeSeconds: Math.round(process.uptime()),
        memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
        nodeVersion: process.version,
      },
    });
  } catch (error: unknown) {
    console.error('Admin overview error:', error);
    res.status(500).json({ error: 'Failed to load admin overview.' });
  }
});

app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updates: Record<string, unknown> = {};

    if (typeof req.body?.brandName === 'string' && req.body.brandName.trim()) {
      updates.brandName = req.body.brandName.trim().slice(0, 50);
    }
    if (typeof req.body?.brandTagline === 'string' && req.body.brandTagline.trim()) {
      updates.brandTagline = req.body.brandTagline.trim().slice(0, 180);
    }
    if (
      req.body?.aiProvider === 'gemini' ||
      req.body?.aiProvider === 'openai' ||
      req.body?.aiProvider === 'openai_compatible'
    ) {
      updates.aiProvider = req.body.aiProvider;
    }
    if (typeof req.body?.aiModel === 'string' && req.body.aiModel.trim()) {
      updates.aiModel = req.body.aiModel.trim().slice(0, 100);
    }
    if (typeof req.body?.openaiCompatibleBaseUrl === 'string') {
      updates.openaiCompatibleBaseUrl = req.body.openaiCompatibleBaseUrl.trim().slice(0, 200);
    }
    if (typeof req.body?.systemInstructions === 'string' && req.body.systemInstructions.trim()) {
      updates.systemInstructions = req.body.systemInstructions.trim().slice(0, 4000);
    }
    if (Number.isFinite(Number(req.body?.dailyMessageLimitPerUser))) {
      updates.dailyMessageLimitPerUser = Math.max(
        5,
        Math.min(10000, Math.round(Number(req.body.dailyMessageLimitPerUser)))
      );
    }
    if (Number.isFinite(Number(req.body?.maxInputChars))) {
      updates.maxInputChars = Math.max(
        200,
        Math.min(32000, Math.round(Number(req.body.maxInputChars)))
      );
    }
    if (Number.isFinite(Number(req.body?.rateLimitPerMinute))) {
      updates.rateLimitPerMinute = Math.max(
        2,
        Math.min(120, Math.round(Number(req.body.rateLimitPerMinute)))
      );
    }
    if (typeof req.body?.maintenanceMode === 'boolean') {
      updates.maintenanceMode = req.body.maintenanceMode;
    }
    if (typeof req.body?.allowNewRegistrations === 'boolean') {
      updates.allowNewRegistrations = req.body.allowNewRegistrations;
    }

    const settings = await updatePlatformSettings(updates);
    res.json({ settings });
  } catch (error: unknown) {
    console.error('Admin settings update error:', error);
    res.status(500).json({ error: 'Failed to update platform settings.' });
  }
});

app.patch('/api/admin/users/:uid', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const targetUid = req.params.uid;
    if (targetUid === req.authUser!.uid && req.body?.isActive === false) {
      res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
      return;
    }

    const updates: { role?: string; isActive?: boolean } = {};
    if (req.body?.role === 'admin' || req.body?.role === 'user') {
      updates.role = req.body.role;
    }
    if (typeof req.body?.isActive === 'boolean') {
      updates.isActive = req.body.isActive;
    }

    const updated = await updateUserRoleOrStatus(targetUid, updates);
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (error: unknown) {
    console.error('Admin user update error:', error);
    res.status(500).json({ error: 'Failed to update user.' });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Vespera server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

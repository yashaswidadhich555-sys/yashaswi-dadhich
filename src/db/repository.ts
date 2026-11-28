import { and, asc, count, desc, eq, gte, ilike, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  conversations,
  feedback,
  messages,
  platformSettings,
  usageLogs,
  userPreferences,
  users,
} from './schema.ts';

const DEFAULT_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'mukutmani555@gmail.com'
).toLowerCase();

export function isDesignatedAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;
}

export async function getOrCreateGoogleUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string | null
) {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const role = isDesignatedAdminEmail(normalizedEmail) ? 'admin' : 'user';
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingByEmail.length > 0 && existingByEmail[0].uid !== uid) {
      const [updated] = await db
        .update(users)
        .set({
          uid,
          displayName: displayName || existingByEmail[0].displayName,
          photoUrl: photoUrl ?? existingByEmail[0].photoUrl,
          authProvider: 'google',
          role: isDesignatedAdminEmail(normalizedEmail)
            ? 'admin'
            : existingByEmail[0].role,
          updatedAt: new Date(),
        })
        .where(eq(users.email, normalizedEmail))
        .returning();
      await ensureUserPreferences(updated.uid);
      return updated;
    }

    const [user] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName || normalizedEmail.split('@')[0] || 'User',
        photoUrl: photoUrl ?? null,
        authProvider: 'google',
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName || undefined,
          photoUrl: photoUrl ?? undefined,
          role: isDesignatedAdminEmail(normalizedEmail) ? 'admin' : undefined,
          updatedAt: new Date(),
        },
      })
      .returning();

    await ensureUserPreferences(user.uid);
    return user;
  } catch (error) {
    console.error('Database error in getOrCreateGoogleUser:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);
    return user || null;
  } catch (error) {
    console.error('Database error in getUserByUid:', error);
    throw new Error('Failed to retrieve user profile.', { cause: error });
  }
}

export async function getUserByEmail(email: string) {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.trim().toLowerCase()))
      .limit(1);
    return user || null;
  } catch (error) {
    console.error('Database error in getUserByEmail:', error);
    throw new Error('Failed to query user account.', { cause: error });
  }
}

export async function createEmailUser(params: {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
}) {
  try {
    const normalizedEmail = params.email.trim().toLowerCase();
    const role = isDesignatedAdminEmail(normalizedEmail) ? 'admin' : 'user';
    const [user] = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: normalizedEmail,
        displayName: params.displayName.trim() || 'User',
        passwordHash: params.passwordHash,
        authProvider: 'email',
        role,
      })
      .returning();

    await ensureUserPreferences(user.uid);
    return user;
  } catch (error) {
    console.error('Database error in createEmailUser:', error);
    throw new Error('Failed to create user account.', { cause: error });
  }
}

export async function updateUserProfile(
  uid: string,
  updates: { displayName?: string; passwordHash?: string }
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        ...(updates.displayName !== undefined
          ? { displayName: updates.displayName.trim() }
          : {}),
        ...(updates.passwordHash !== undefined
          ? { passwordHash: updates.passwordHash }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Database error in updateUserProfile:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}

export async function setPasswordResetCode(
  email: string,
  resetCodeHash: string,
  expiresAt: Date
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        resetCodeHash,
        resetCodeExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(users.email, email.trim().toLowerCase()))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Database error in setPasswordResetCode:', error);
    throw new Error('Failed to initiate password reset.', { cause: error });
  }
}

export async function resetUserPasswordWithCode(
  email: string,
  newPasswordHash: string
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        passwordHash: newPasswordHash,
        resetCodeHash: null,
        resetCodeExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.email, email.trim().toLowerCase()))
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Database error in resetUserPasswordWithCode:', error);
    throw new Error('Failed to reset password.', { cause: error });
  }
}

export async function deleteUserAccount(uid: string) {
  try {
    await db.delete(users).where(eq(users.uid, uid));
  } catch (error) {
    console.error('Database error in deleteUserAccount:', error);
    throw new Error('Failed to delete account.', { cause: error });
  }
}

export async function ensureUserPreferences(userUid: string) {
  try {
    await db
      .insert(userPreferences)
      .values({ userUid })
      .onConflictDoNothing({ target: userPreferences.userUid });

    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userUid, userUid))
      .limit(1);
    return prefs;
  } catch (error) {
    console.error('Database error in ensureUserPreferences:', error);
    throw new Error('Failed to load user preferences.', { cause: error });
  }
}

export async function updateUserPreferences(
  userUid: string,
  updates: {
    theme?: string;
    responseStyle?: string;
    sendOnEnter?: boolean;
    streamResponses?: boolean;
    customInstructions?: string;
  }
) {
  try {
    await ensureUserPreferences(userUid);
    const [updated] = await db
      .update(userPreferences)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(userPreferences.userUid, userUid))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database error in updateUserPreferences:', error);
    throw new Error('Failed to save user preferences.', { cause: error });
  }
}

export async function listUserConversations(
  userUid: string,
  search?: string,
  limit = 40,
  offset = 0
) {
  try {
    const conditions = search?.trim()
      ? and(
          eq(conversations.userUid, userUid),
          ilike(conversations.title, `%${search.trim()}%`)
        )
      : eq(conversations.userUid, userUid);

    return await db
      .select()
      .from(conversations)
      .where(conditions)
      .orderBy(desc(conversations.updatedAt))
      .limit(limit)
      .offset(offset);
  } catch (error) {
    console.error('Database error in listUserConversations:', error);
    throw new Error('Failed to fetch conversation history.', { cause: error });
  }
}

export async function createConversation(userUid: string, title = 'New Conversation') {
  try {
    const [conv] = await db
      .insert(conversations)
      .values({
        userUid,
        title: title.slice(0, 120) || 'New Conversation',
      })
      .returning();
    return conv;
  } catch (error) {
    console.error('Database error in createConversation:', error);
    throw new Error('Failed to create conversation.', { cause: error });
  }
}

export async function getOwnedConversation(userUid: string, conversationId: number) {
  try {
    const [conv] = await db
      .select()
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userUid, userUid)
        )
      )
      .limit(1);
    return conv || null;
  } catch (error) {
    console.error('Database error in getOwnedConversation:', error);
    throw new Error('Failed to verify conversation access.', { cause: error });
  }
}

export async function renameOwnedConversation(
  userUid: string,
  conversationId: number,
  title: string
) {
  try {
    const [updated] = await db
      .update(conversations)
      .set({
        title: title.trim().slice(0, 120),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userUid, userUid)
        )
      )
      .returning();
    return updated || null;
  } catch (error) {
    console.error('Database error in renameOwnedConversation:', error);
    throw new Error('Failed to rename conversation.', { cause: error });
  }
}

export async function deleteOwnedConversation(
  userUid: string,
  conversationId: number
) {
  try {
    const deleted = await db
      .delete(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userUid, userUid)
        )
      )
      .returning({ id: conversations.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteOwnedConversation:', error);
    throw new Error('Failed to delete conversation.', { cause: error });
  }
}

export async function clearAllUserConversations(userUid: string) {
  try {
    await db.delete(conversations).where(eq(conversations.userUid, userUid));
  } catch (error) {
    console.error('Database error in clearAllUserConversations:', error);
    throw new Error('Failed to clear conversation history.', { cause: error });
  }
}

export async function getConversationMessages(
  userUid: string,
  conversationId: number
) {
  try {
    const conv = await getOwnedConversation(userUid, conversationId);
    if (!conv) return null;

    const rows = await db
      .select()
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.userUid, userUid)
        )
      )
      .orderBy(asc(messages.createdAt), asc(messages.id));

    const userFeedback = await db
      .select()
      .from(feedback)
      .where(
        and(
          eq(feedback.conversationId, conversationId),
          eq(feedback.userUid, userUid)
        )
      );

    const feedbackMap = new Map<number, string>();
    for (const f of userFeedback) {
      feedbackMap.set(f.messageId, f.rating);
    }

    return {
      conversation: conv,
      messages: rows.map((m) => ({
        ...m,
        feedbackRating: feedbackMap.get(m.id) || null,
      })),
    };
  } catch (error) {
    console.error('Database error in getConversationMessages:', error);
    throw new Error('Failed to load messages.', { cause: error });
  }
}

export async function addMessage(params: {
  conversationId: number;
  userUid: string;
  role: 'user' | 'assistant';
  content: string;
  modelUsed?: string;
  providerUsed?: string;
  tokenEstimate?: number;
  isError?: boolean;
}) {
  try {
    const [msg] = await db
      .insert(messages)
      .values({
        conversationId: params.conversationId,
        userUid: params.userUid,
        role: params.role,
        content: params.content,
        modelUsed: params.modelUsed ?? null,
        providerUsed: params.providerUsed ?? null,
        tokenEstimate: params.tokenEstimate ?? Math.ceil(params.content.length / 4),
        isError: params.isError ?? false,
      })
      .returning();

    await db
      .update(conversations)
      .set({ updatedAt: new Date() })
      .where(eq(conversations.id, params.conversationId));

    return msg;
  } catch (error) {
    console.error('Database error in addMessage:', error);
    throw new Error('Failed to save message.', { cause: error });
  }
}

export async function deleteMessagesFromId(
  userUid: string,
  conversationId: number,
  fromMessageId: number
) {
  try {
    await db
      .delete(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.userUid, userUid),
          gte(messages.id, fromMessageId)
        )
      );
  } catch (error) {
    console.error('Database error in deleteMessagesFromId:', error);
    throw new Error('Failed to remove previous response for regeneration.', {
      cause: error,
    });
  }
}

export async function submitMessageFeedback(params: {
  userUid: string;
  conversationId: number;
  messageId: number;
  rating: 'helpful' | 'unhelpful';
  comment?: string;
}) {
  try {
    const conv = await getOwnedConversation(params.userUid, params.conversationId);
    if (!conv) return null;

    const existing = await db
      .select()
      .from(feedback)
      .where(
        and(
          eq(feedback.messageId, params.messageId),
          eq(feedback.userUid, params.userUid)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const [updated] = await db
        .update(feedback)
        .set({
          rating: params.rating,
          comment: params.comment ?? null,
        })
        .where(eq(feedback.id, existing[0].id))
        .returning();
      return updated;
    }

    const [created] = await db
      .insert(feedback)
      .values({
        messageId: params.messageId,
        conversationId: params.conversationId,
        userUid: params.userUid,
        rating: params.rating,
        comment: params.comment ?? null,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database error in submitMessageFeedback:', error);
    throw new Error('Failed to record feedback.', { cause: error });
  }
}

export async function getPlatformSettings() {
  try {
    const rows = await db.select().from(platformSettings).limit(1);
    if (rows.length > 0) return rows[0];

    const [inserted] = await db
      .insert(platformSettings)
      .values({})
      .returning();
    return inserted;
  } catch (error) {
    console.error('Database error in getPlatformSettings:', error);
    throw new Error('Failed to load platform settings.', { cause: error });
  }
}

export async function updatePlatformSettings(updates: {
  brandName?: string;
  brandTagline?: string;
  aiProvider?: string;
  aiModel?: string;
  openaiCompatibleBaseUrl?: string;
  systemInstructions?: string;
  dailyMessageLimitPerUser?: number;
  maxInputChars?: number;
  rateLimitPerMinute?: number;
  maintenanceMode?: boolean;
  allowNewRegistrations?: boolean;
}) {
  try {
    const current = await getPlatformSettings();
    const [updated] = await db
      .update(platformSettings)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(platformSettings.id, current.id))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database error in updatePlatformSettings:', error);
    throw new Error('Failed to update platform settings.', { cause: error });
  }
}

export async function countUserMessagesToday(userUid: string) {
  try {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [result] = await db
      .select({ value: count() })
      .from(messages)
      .where(
        and(
          eq(messages.userUid, userUid),
          eq(messages.role, 'user'),
          gte(messages.createdAt, startOfDay)
        )
      );
    return Number(result?.value || 0);
  } catch (error) {
    console.error('Database error in countUserMessagesToday:', error);
    throw new Error('Failed to verify daily usage quota.', { cause: error });
  }
}

export async function recordUsageLog(params: {
  userUid: string;
  provider: string;
  model: string;
  promptChars: number;
  responseChars: number;
  latencyMs: number;
  status: 'success' | 'blocked_safety' | 'error';
}) {
  try {
    await db.insert(usageLogs).values(params);
  } catch (error) {
    console.error('Database error in recordUsageLog:', error);
  }
}

export async function getAdminAnalytics() {
  try {
    const [userCountRow] = await db.select({ value: count() }).from(users);
    const [convCountRow] = await db.select({ value: count() }).from(conversations);
    const [msgCountRow] = await db.select({ value: count() }).from(messages);
    const [helpfulRow] = await db
      .select({ value: count() })
      .from(feedback)
      .where(eq(feedback.rating, 'helpful'));
    const [unhelpfulRow] = await db
      .select({ value: count() })
      .from(feedback)
      .where(eq(feedback.rating, 'unhelpful'));

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [requests24hRow] = await db
      .select({ value: count() })
      .from(usageLogs)
      .where(gte(usageLogs.createdAt, last24h));

    const [avgLatencyRow] = await db
      .select({
        avg: sql<number>`COALESCE(AVG(${usageLogs.latencyMs}), 0)`,
      })
      .from(usageLogs)
      .where(eq(usageLogs.status, 'success'));

    const recentLogs = await db
      .select({
        id: usageLogs.id,
        provider: usageLogs.provider,
        model: usageLogs.model,
        promptChars: usageLogs.promptChars,
        responseChars: usageLogs.responseChars,
        latencyMs: usageLogs.latencyMs,
        status: usageLogs.status,
        createdAt: usageLogs.createdAt,
      })
      .from(usageLogs)
      .orderBy(desc(usageLogs.createdAt))
      .limit(20);

    const registeredUsers = await db
      .select({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        authProvider: users.authProvider,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(50);

    return {
      totals: {
        users: Number(userCountRow?.value || 0),
        conversations: Number(convCountRow?.value || 0),
        messages: Number(msgCountRow?.value || 0),
        requests24h: Number(requests24hRow?.value || 0),
        avgLatencyMs: Math.round(Number(avgLatencyRow?.avg || 0)),
        helpfulFeedback: Number(helpfulRow?.value || 0),
        unhelpfulFeedback: Number(unhelpfulRow?.value || 0),
      },
      recentUsage: recentLogs,
      users: registeredUsers,
    };
  } catch (error) {
    console.error('Database error in getAdminAnalytics:', error);
    throw new Error('Failed to load admin analytics.', { cause: error });
  }
}

export async function updateUserRoleOrStatus(
  targetUid: string,
  updates: { role?: string; isActive?: boolean }
) {
  try {
    const [updated] = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, targetUid))
      .returning({
        uid: users.uid,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        isActive: users.isActive,
      });
    return updated || null;
  } catch (error) {
    console.error('Database error in updateUserRoleOrStatus:', error);
    throw new Error('Failed to update user status.', { cause: error });
  }
}

import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull().default('User'),
  photoUrl: text('photo_url'),
  passwordHash: text('password_hash'),
  authProvider: text('auth_provider').notNull().default('google'),
  role: text('role').notNull().default('user'),
  resetCodeHash: text('reset_code_hash'),
  resetCodeExpiresAt: timestamp('reset_code_expires_at'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  theme: text('theme').notNull().default('dark'),
  responseStyle: text('response_style').notNull().default('balanced'),
  sendOnEnter: boolean('send_on_enter').notNull().default(true),
  streamResponses: boolean('stream_responses').notNull().default(true),
  customInstructions: text('custom_instructions').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull().default('New Conversation'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  role: text('role').notNull(),
  content: text('content').notNull(),
  modelUsed: text('model_used'),
  providerUsed: text('provider_used'),
  tokenEstimate: integer('token_estimate').notNull().default(0),
  isError: boolean('is_error').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const feedback = pgTable('feedback', {
  id: serial('id').primaryKey(),
  messageId: integer('message_id')
    .notNull()
    .references(() => messages.id, { onDelete: 'cascade' }),
  conversationId: integer('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  rating: text('rating').notNull(),
  comment: text('comment'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').notNull().default('Vespera'),
  brandTagline: text('brand_tagline')
    .notNull()
    .default('Thoughtful text intelligence for study, engineering, and synthesis.'),
  aiProvider: text('ai_provider').notNull().default('gemini'),
  aiModel: text('ai_model').notNull().default('gemini-4-hydrogen'),
  openaiCompatibleBaseUrl: text('openai_compatible_base_url')
    .notNull()
    .default('https://api.openai.com/v1'),
  systemInstructions: text('system_instructions')
    .notNull()
    .default(
      'You are Vespera, a professional, intelligent, polite, and knowledgeable text-only AI assistant. Be respectful, patient, clear, and well-structured. Explain complex concepts step by step when helpful, and remain concise when a direct answer is best. Use prior conversation context naturally without asking the user to repeat details already shared. Never pretend to be human, a real person, or a licensed medical, legal, or financial professional. If you are uncertain or lack verified live information, state that uncertainty honestly rather than inventing facts or fabricated search results. Refuse harmful, abusive, sexually explicit, or dangerous illegal requests politely without lecturing.'
    ),
  dailyMessageLimitPerUser: integer('daily_message_limit_per_user').notNull().default(100),
  maxInputChars: integer('max_input_chars').notNull().default(8000),
  rateLimitPerMinute: integer('rate_limit_per_minute').notNull().default(20),
  maintenanceMode: boolean('maintenance_mode').notNull().default(false),
  allowNewRegistrations: boolean('allow_new_registrations').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usageLogs = pgTable('usage_logs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  model: text('model').notNull(),
  promptChars: integer('prompt_chars').notNull().default(0),
  responseChars: integer('response_chars').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  status: text('status').notNull().default('success'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [users.uid],
    references: [userPreferences.userUid],
  }),
  conversations: many(conversations),
  messages: many(messages),
  feedback: many(feedback),
  usageLogs: many(usageLogs),
}));

export const conversationsRelations = relations(conversations, ({ one, many }) => ({
  user: one(users, {
    fields: [conversations.userUid],
    references: [users.uid],
  }),
  messages: many(messages),
}));

export const messagesRelations = relations(messages, ({ one, many }) => ({
  conversation: one(conversations, {
    fields: [messages.conversationId],
    references: [conversations.id],
  }),
  user: one(users, {
    fields: [messages.userUid],
    references: [users.uid],
  }),
  feedback: many(feedback),
}));

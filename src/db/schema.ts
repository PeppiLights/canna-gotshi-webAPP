import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, json, real } from 'drizzle-orm/pg-core';

// Users Table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  nickname: text('nickname').default('New Grower'),
  favoriteStrain: text('favorite_strain').default(''),
  bio: text('bio').default(''),
  avatarSeed: text('avatar_seed').default('gotshi-default'),
  totalHarvests: integer('total_harvests').default(0),
  totalYield: integer('total_yield').default(0),
  coins: integer('coins').default(100),
  xp: integer('xp').default(0),
  streakDays: integer('streak_days').default(0),
  lastLoginDate: text('last_login_date').default(''),
  preferences: json('preferences').default({ isAudioEnabled: true, preferredMusicTheme: 'reggae' }),
  savedGame: json('saved_game'), // To store full state if needed
  createdAt: timestamp('created_at').defaultNow(),
});

// Harvest Records Table (relational logging for leaderboard and statistics)
export const harvestRecords = pgTable('harvest_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  userName: text('user_name').notNull(),
  plantName: text('plant_name').notNull(),
  strainId: text('strain_id').notNull(),
  strainName: text('strain_name').notNull(),
  yieldGrams: real('yield_grams').notNull(),
  potencyPct: real('potency_pct').notNull(),
  harvestedAt: timestamp('harvested_at').defaultNow(),
});

// Define Relationships
export const usersRelations = relations(users, ({ many }) => ({
  harvestRecords: many(harvestRecords),
}));

export const harvestRecordsRelations = relations(harvestRecords, ({ one }) => ({
  user: one(users, {
    fields: [harvestRecords.userId],
    references: [users.id],
  }),
}));

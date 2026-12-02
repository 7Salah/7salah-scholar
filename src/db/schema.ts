import { relations } from 'drizzle-orm';
import { boolean, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

export interface InstitutionFacultyJson {
  nameAr: string;
  nameFr: string;
  specialties?: string[];
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  isAdmin: boolean('is_admin').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const institutions = pgTable('institutions', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  supabaseId: text('supabase_id').unique(),
  nameAr: text('name_ar').notNull(),
  nameFr: text('name_fr').notNull(),
  shortName: text('short_name').default(''),
  institutionType: text('institution_type').notNull(), // university | university_center | national_higher_school | higher_normal_school | continuing_education
  historicalType: text('historical_type').default(''),
  wilayaCode: text('wilaya_code').notNull(),
  wilayaAr: text('wilaya_ar').notNull(),
  wilayaFr: text('wilaya_fr').notNull(),
  region: text('region').notNull(), // center | east | west
  isSouth: boolean('is_south').notNull().default(false),
  cityAr: text('city_ar').default(''),
  cityFr: text('city_fr').default(''),
  officialWebsite: text('official_website'),
  logoPath: text('logo_path'),
  coverPath: text('cover_path'),
  galleryPaths: jsonb('gallery_paths').$type<string[]>().notNull().default([]),
  descriptionAr: text('description_ar').default(''),
  descriptionFr: text('description_fr').default(''),
  faculties: jsonb('faculties').$type<InstitutionFacultyJson[]>().notNull().default([]),
  academicLevels: jsonb('academic_levels').$type<string[]>().notNull().default(['l1', 'l2', 'l3', 'm1', 'm2', 'phd']),
  establishedYear: integer('established_year'),
  isFeatured: boolean('is_featured').notNull().default(false),
  isVerified: boolean('is_verified').notNull().default(true),
  officialSource: text('official_source').default('MESRS Official National Network'),
  memberCount: integer('member_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const institutionMembers = pgTable(
  'institution_members',
  {
    id: serial('id').primaryKey(),
    institutionId: integer('institution_id')
      .references(() => institutions.id, { onDelete: 'cascade' })
      .notNull(),
    memberKey: text('member_key').notNull(),
    memberName: text('member_name').notNull().default('Scholar'),
    memberHandle: text('member_handle').notNull().default('scholar'),
    academicLevel: text('academic_level').default(''),
    faculty: text('faculty').default(''),
    role: text('role').notNull().default('member'),
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => [uniqueIndex('institution_members_inst_member_uq').on(t.institutionId, t.memberKey)]
);

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  name: text('name').notNull(),
  field: text('field').default(''),
  university: text('university').default(''),
  institutionId: integer('institution_id').references(() => institutions.id, { onDelete: 'set null' }),
  faculty: text('faculty').default(''),
  academicLevel: text('academic_level').default(''),
  academicTitle: text('academic_title').default(''),
  bio: text('bio').default(''),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const studyRooms = pgTable('rooms', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull().unique(),
  title: text('title').notNull(),
  field: text('field').notNull().default('General'),
  university: text('university').default(''),
  institutionId: integer('institution_id').references(() => institutions.id, { onDelete: 'set null' }),
  description: text('description').default(''),
  visibility: text('visibility').notNull().default('public'),
  status: text('status').notNull().default('open'),
  hostUserId: integer('host_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  hostName: text('host_name').notNull(),
  focusDurationMin: integer('focus_duration_min').default(25),
  durationMin: integer('duration_min').default(60),
  scheduledAt: text('scheduled_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const studentMemory = pgTable('student_memory', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  field: text('field').default(''),
  university: text('university').default(''),
  institutionId: integer('institution_id').references(() => institutions.id, { onDelete: 'set null' }),
  faculty: text('faculty').default(''),
  academicLevel: text('academic_level').default(''),
  lastTopic: text('last_topic').default(''),
  memoryNotes: text('memory_notes').default(''),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [users.id],
    references: [profiles.userId],
  }),
  memory: one(studentMemory, {
    fields: [users.id],
    references: [studentMemory.userId],
  }),
  rooms: many(studyRooms),
}));

export const institutionsRelations = relations(institutions, ({ many }) => ({
  members: many(institutionMembers),
  profiles: many(profiles),
  rooms: many(studyRooms),
}));

export const institutionMembersRelations = relations(institutionMembers, ({ one }) => ({
  institution: one(institutions, {
    fields: [institutionMembers.institutionId],
    references: [institutions.id],
  }),
}));

export const profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, {
    fields: [profiles.userId],
    references: [users.id],
  }),
  institution: one(institutions, {
    fields: [profiles.institutionId],
    references: [institutions.id],
  }),
}));

export const studyRoomsRelations = relations(studyRooms, ({ one }) => ({
  host: one(users, {
    fields: [studyRooms.hostUserId],
    references: [users.id],
  }),
  institution: one(institutions, {
    fields: [studyRooms.institutionId],
    references: [institutions.id],
  }),
}));

export const studentMemoryRelations = relations(studentMemory, ({ one }) => ({
  user: one(users, {
    fields: [studentMemory.userId],
    references: [users.id],
  }),
}));

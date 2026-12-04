import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from 'drizzle-orm/pg-core';
import { customer } from './customer.js';
import { organization } from './organization.js';
import { job } from './job.js';

export const customerJobFeedback = pgTable.withRLS(
  'customer_job_feedback',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    customerId: text('customer_id')
      .notNull()
      .references(() => customer.id, { onDelete: 'cascade' }),
    jobId: text('job_id')
      .notNull()
      .references(() => job.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    unique('customer_job_feedback_job_uidx').on(table.jobId),
    index('customer_job_feedback_customer_idx').on(
      table.organizationId,
      table.customerId,
    ),
    check(
      'customer_job_feedback_rating_check',
      sql`${table.rating} between 1 and 5`,
    ),
  ],
);

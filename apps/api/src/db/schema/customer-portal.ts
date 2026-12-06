import { index, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { customer } from './customer.js';
import { organization } from './organization.js';
import { user } from './auth.js';

export const portalScopeEnum = pgEnum('customer_portal_scope', [
  'CUSTOMER_PORTAL',
]);

export const customerPortalAccess = pgTable.withRLS(
  'customer_portal_access',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    customerId: text('customer_id')
      .notNull()
      .references(() => customer.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    scope: portalScopeEnum('scope').notNull(),
    issuedBy: text('issued_by').references(() => user.id, {
      onDelete: 'set null',
    }),
    expiresAt: timestamp('expires_at').notNull(),
    revokedAt: timestamp('revoked_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('portal_access_customer_idx').on(
      table.organizationId,
      table.customerId,
    ),
  ],
);

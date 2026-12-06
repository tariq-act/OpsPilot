/**
 * Drizzle table definitions.
 *
 * Better Auth CLI writes to `auth.ts` (`bun run auth:generate`).
 * Business / tenant tables live alongside it so regenerating auth does not
 * wipe organization or customer schema.
 */
export * from './auth.js';
export * from './organization.js';
export * from './invitation.js';
export * from './customer.js';
export * from './service-request.js';
export * from './job.js';
export * from './technician.js';
export * from './job-assignment.js';
export * from './job-note.js';
export * from './job-photo.js';
export * from './job-activity.js';
export * from './invoice.js';
export * from './payment.js';
export * from './customer-notification.js';
export * from './customer-follow-up.js';
export * from './automation.js';
export * from './audit-log.js';
export * from './customer-portal.js';
export * from './customer-job-feedback.js';

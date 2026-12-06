import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, desc, eq, gt, inArray, isNull, ne } from 'drizzle-orm';
import { db } from '../db/index.js';
import {
  customer,
  customerPortalAccess as access,
  customerJobFeedback as feedback,
  customerFollowUp,
  serviceRequest,
  job,
  invoice,
  invoiceItem,
} from '../db/schema/index.js';
import {
  createServiceRequest,
  findActiveMembership,
  findCustomerInOrganization,
  isManagerRole,
} from '../db/queries/index.js';
import { AuditAction, AuditEntityType } from '../audit/audit.actions.js';
import { AuditService } from '../audit/audit.service.js';
import { resolveWebOrigin } from '../lib/web-origin.js';
import type {
  CreatePortalLinkDto,
  PortalFeedbackDto,
  PortalRequestDto,
} from './customer-portal.dto.js';

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type AccessScope = {
  id: string;
  organizationId: string;
  customerId: string;
  expiresAt: Date;
};
const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const linkFields = {
  id: access.id,
  expiresAt: access.expiresAt,
  revokedAt: access.revokedAt,
  createdAt: access.createdAt,
};

@Injectable()
export class CustomerPortalService {
  constructor(private readonly audit: AuditService) {}

  private async requireManager(actor: string, org: string, customerId: string) {
    const membership = await findActiveMembership(org, actor);
    if (!membership || !isManagerRole(membership.role))
      throw new ForbiddenException(
        'Only owners and admins can manage customer portal access',
      );
    const row = await findCustomerInOrganization(org, customerId);
    if (!row) throw new NotFoundException('Customer not found');
    return row;
  }

  async issue(
    actor: string,
    org: string,
    customerId: string,
    dto: CreatePortalLinkDto,
  ) {
    const row = await this.requireManager(actor, org, customerId);
    if (row.status !== 'ACTIVE')
      throw new ConflictException('Customer is inactive');
    const token = randomBytes(32).toString('base64url');
    const url = `${resolveWebOrigin()}/portal#${token}`;
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + dto.expiresInDays * 86400000);
    await db
      .insert(access)
      .values({
        id,
        organizationId: org,
        customerId,
        tokenHash: hash(token),
        scope: 'CUSTOMER_PORTAL',
        issuedBy: actor,
        expiresAt,
      });
    await this.audit.record({
      organizationId: org,
      actorUserId: actor,
      action: AuditAction.CUSTOMER_PORTAL_LINK_CREATED,
      entityType: AuditEntityType.CUSTOMER,
      entityId: customerId,
      metadata: { portalLinkId: id },
    });
    return { id, url, expiresAt };
  }

  async list(actor: string, org: string, customerId: string) {
    await this.requireManager(actor, org, customerId);
    const links = await db
      .select(linkFields)
      .from(access)
      .where(
        and(eq(access.organizationId, org), eq(access.customerId, customerId)),
      )
      .orderBy(desc(access.createdAt));
    const responses = await db
      .select({
        id: feedback.id,
        jobId: feedback.jobId,
        rating: feedback.rating,
        comment: feedback.comment,
        createdAt: feedback.createdAt,
        title: job.title,
      })
      .from(feedback)
      .innerJoin(
        job,
        and(
          eq(job.id, feedback.jobId),
          eq(job.organizationId, feedback.organizationId),
          eq(job.customerId, feedback.customerId),
        ),
      )
      .where(
        and(
          eq(feedback.organizationId, org),
          eq(feedback.customerId, customerId),
        ),
      )
      .orderBy(desc(feedback.createdAt));
    return { links, feedback: responses };
  }

  async revoke(actor: string, org: string, customerId: string, id: string) {
    await this.requireManager(actor, org, customerId);
    const [row] = await db
      .update(access)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(access.id, id),
          eq(access.organizationId, org),
          eq(access.customerId, customerId),
          isNull(access.revokedAt),
        ),
      )
      .returning({ id: access.id });
    if (!row) throw new NotFoundException('Active portal link not found');
    await this.audit.record({
      organizationId: org,
      actorUserId: actor,
      action: AuditAction.CUSTOMER_PORTAL_LINK_REVOKED,
      entityType: AuditEntityType.CUSTOMER,
      entityId: customerId,
      metadata: { portalLinkId: id },
    });
    return { id };
  }

  // Lock the access row across each operation so revocation and customer writes
  // are serialized. The caller never supplies a customer or organization ID.
  private async withAccess<T>(
    authorization: string | undefined,
    run: (tx: Transaction, scope: AccessScope) => Promise<T>,
  ): Promise<T> {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization ?? '')?.[1];
    if (!token)
      throw new UnauthorizedException('Invalid or expired portal access');
    return db.transaction(async (tx) => {
      const [scope] = await tx
        .select({
          id: access.id,
          organizationId: access.organizationId,
          customerId: access.customerId,
          expiresAt: access.expiresAt,
        })
        .from(access)
        .innerJoin(
          customer,
          and(
            eq(customer.id, access.customerId),
            eq(customer.organizationId, access.organizationId),
            eq(customer.status, 'ACTIVE'),
          ),
        )
        .where(
          and(
            eq(access.tokenHash, hash(token)),
            eq(access.scope, 'CUSTOMER_PORTAL'),
            isNull(access.revokedAt),
            gt(access.expiresAt, new Date()),
          ),
        )
        .for('update')
        .limit(1);
      if (!scope || scope.expiresAt <= new Date())
        throw new UnauthorizedException('Invalid or expired portal access');
      return run(tx, scope);
    });
  }

  async overview(authorization: string | undefined) {
    return this.withAccess(authorization, async (tx, scope) => {
      const { organizationId, customerId, expiresAt } = scope;
      const requests = await tx
        .select({
          id: serviceRequest.id,
          title: serviceRequest.title,
          status: serviceRequest.status,
          preferredDate: serviceRequest.preferredDate,
          preferredTime: serviceRequest.preferredTime,
          createdAt: serviceRequest.createdAt,
        })
        .from(serviceRequest)
        .where(
          and(
            eq(serviceRequest.organizationId, organizationId),
            eq(serviceRequest.customerId, customerId),
          ),
        )
        .orderBy(desc(serviceRequest.createdAt));
      const ownedRequest = and(
        eq(serviceRequest.id, job.requestId),
        eq(serviceRequest.organizationId, job.organizationId),
        eq(serviceRequest.customerId, job.customerId),
      );
      const jobs = await tx
        .select({
          id: job.id,
          requestId: job.requestId,
          title: serviceRequest.title,
          status: job.status,
          scheduledStart: job.scheduledStart,
          scheduledEnd: job.scheduledEnd,
          completedAt: job.completedAt,
          feedbackSubmitted: feedback.id,
        })
        .from(job)
        .innerJoin(serviceRequest, ownedRequest)
        .leftJoin(
          feedback,
          and(
            eq(feedback.jobId, job.id),
            eq(feedback.organizationId, job.organizationId),
            eq(feedback.customerId, job.customerId),
          ),
        )
        .where(
          and(
            eq(job.organizationId, organizationId),
            eq(job.customerId, customerId),
            ne(job.status, 'DRAFT'),
          ),
        )
        .orderBy(desc(job.createdAt));
      // VOID can originate from an unpublished draft, so never publish it here.
      const invoices = await tx
        .select({
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          subtotal: invoice.subtotal,
          discount: invoice.discount,
          tax: invoice.tax,
          total: invoice.total,
          amountPaid: invoice.amountPaid,
          amountDue: invoice.amountDue,
          currency: invoice.currency,
          issuedAt: invoice.issuedAt,
          dueAt: invoice.dueAt,
        })
        .from(invoice)
        .innerJoin(
          job,
          and(
            eq(job.id, invoice.jobId),
            eq(job.organizationId, invoice.organizationId),
            eq(job.customerId, invoice.customerId),
            ne(job.status, 'DRAFT'),
          ),
        )
        .innerJoin(serviceRequest, ownedRequest)
        .where(
          and(
            eq(invoice.organizationId, organizationId),
            eq(invoice.customerId, customerId),
            inArray(invoice.status, [
              'SENT',
              'PARTIALLY_PAID',
              'PAID',
              'OVERDUE',
            ]),
          ),
        )
        .orderBy(desc(invoice.createdAt));
      const items = invoices.length
        ? await tx
            .select({
              invoiceId: invoiceItem.invoiceId,
              description: invoiceItem.description,
              quantity: invoiceItem.quantity,
              unitPrice: invoiceItem.unitPrice,
              amount: invoiceItem.amount,
            })
            .from(invoiceItem)
            .where(
              inArray(
                invoiceItem.invoiceId,
                invoices.map((row) => row.id),
              ),
            )
        : [];
      return {
        expiresAt,
        requests,
        jobs: jobs.map((row) => ({
          ...row,
          feedbackSubmitted: Boolean(row.feedbackSubmitted),
        })),
        invoices: invoices.map((row) => ({
          ...row,
          items: items
            .filter((item) => item.invoiceId === row.id)
            .map(({ description, quantity, unitPrice, amount }) => ({
              description,
              quantity,
              unitPrice,
              amount,
            })),
        })),
      };
    });
  }

  async submitRequest(
    authorization: string | undefined,
    dto: PortalRequestDto,
  ) {
    const result = await this.withAccess(authorization, async (tx, scope) => {
      const id = randomUUID();
      await createServiceRequest(
        {
          id,
          organizationId: scope.organizationId,
          customerId: scope.customerId,
          portalAccessId: scope.id,
          createdBy: null,
          title: dto.title,
          description: dto.description,
          serviceAddress: dto.serviceAddress,
          preferredDate: new Date(dto.preferredDate),
          preferredTime: dto.preferredTime,
          priority: 'MEDIUM',
          source: 'WEBSITE',
        },
        tx,
      );
      return { id, scope };
    });
    await this.audit.record({
      organizationId: result.scope.organizationId,
      actorUserId: null,
      action: AuditAction.SERVICE_REQUEST_CREATED,
      entityType: AuditEntityType.SERVICE_REQUEST,
      entityId: result.id,
      metadata: { source: 'CUSTOMER_PORTAL' },
    });
    return { id: result.id };
  }

  async submitFeedback(
    authorization: string | undefined,
    jobId: string,
    dto: PortalFeedbackDto,
  ) {
    const result = await this.withAccess(authorization, async (tx, scope) => {
      const [owned] = await tx
        .select({ status: job.status })
        .from(job)
        .innerJoin(
          serviceRequest,
          and(
            eq(serviceRequest.id, job.requestId),
            eq(serviceRequest.organizationId, job.organizationId),
            eq(serviceRequest.customerId, job.customerId),
          ),
        )
        .where(
          and(
            eq(job.id, jobId),
            eq(job.organizationId, scope.organizationId),
            eq(job.customerId, scope.customerId),
          ),
        )
        .for('update');
      if (!owned || owned.status === 'DRAFT')
        throw new NotFoundException('Job not found');
      if (owned.status !== 'COMPLETED')
        throw new ConflictException(
          'Feedback is only available for completed jobs',
        );
      const [created] = await tx
        .insert(feedback)
        .values({
          id: randomUUID(),
          organizationId: scope.organizationId,
          customerId: scope.customerId,
          jobId,
          rating: dto.rating,
          comment: dto.comment || null,
        })
        .onConflictDoNothing({ target: feedback.jobId })
        .returning({ id: feedback.id });
      if (!created) throw new ConflictException('Feedback already submitted');
      await tx
        .update(customerFollowUp)
        .set({ status: 'COMPLETED' })
        .where(
          and(
            eq(customerFollowUp.organizationId, scope.organizationId),
            eq(customerFollowUp.customerId, scope.customerId),
            eq(customerFollowUp.jobId, jobId),
            eq(customerFollowUp.type, 'FEEDBACK'),
            inArray(customerFollowUp.status, ['PENDING', 'SCHEDULED']),
          ),
        );
      return { id: created.id, scope };
    });
    await this.audit.record({
      organizationId: result.scope.organizationId,
      actorUserId: null,
      action: AuditAction.CUSTOMER_JOB_FEEDBACK_SUBMITTED,
      entityType: AuditEntityType.JOB,
      entityId: jobId,
      metadata: { source: 'CUSTOMER_PORTAL' },
    });
    return { id: result.id };
  }
}

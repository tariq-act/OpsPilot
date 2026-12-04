import 'reflect-metadata';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuthGuard } from '@thallesp/nestjs-better-auth';
import request from 'supertest';

const pg = new PGlite();
const testDb = drizzle({ client: pg });
jest.unstable_mockModule('../src/db/index.js', () => ({ db: testDb }));
const { CustomerPortalModule } =
  await import('../src/customer-portal/customer-portal.module.js');
const { AuditModule } = await import('../src/audit/audit.module.js');
const { CustomerPortalService } =
  await import('../src/customer-portal/customer-portal.service.js');
const { PortalRequestDto } =
  await import('../src/customer-portal/customer-portal.dto.js');
const { plainToInstance } = await import('class-transformer');
const { validate } = await import('class-validator');
let app: INestApplication;
let service: InstanceType<typeof CustomerPortalService>;
const payload = {
  title: 'Repair faucet',
  description: 'Leaking',
  serviceAddress: '10 Oak Street',
  preferredDate: '2027-02-15',
  preferredTime: '10:30',
};

beforeAll(async () => {
  const migrations = new URL('../src/db/migrations/', import.meta.url);
  for (const dir of readdirSync(migrations).sort()) {
    const sql = readFileSync(
      new URL(`${dir}/migration.sql`, migrations),
      'utf8',
    );
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim()) await pg.exec(statement);
    }
  }
  const module = await Test.createTestingModule({
    imports: [AuditModule, CustomerPortalModule],
  }).compile();
  app = module.createNestApplication();
  service = app.get(CustomerPortalService);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const options = {
    auth: {
      api: {
        getSession: async ({ headers }: { headers: Headers }) => {
          const actor = headers.get('cookie')?.split('session=')[1];
          return actor
            ? { user: { id: actor }, session: { id: `session-${actor}` } }
            : null;
        },
      },
    },
  } as unknown as ConstructorParameters<typeof AuthGuard>[1];
  app.useGlobalGuards(new AuthGuard(new Reflector(), options));
  await app.init();
}, 30000);

beforeEach(async () => {
  await pg.exec(`
    TRUNCATE organization, "user" CASCADE;
    INSERT INTO "user" (id,name,email) VALUES ('owner','Owner','owner@test.dev'), ('admin','Admin','admin@test.dev'), ('dispatcher','Dispatcher','dispatcher@test.dev'), ('suspended','Suspended','suspended@test.dev'), ('other','Other','other@test.dev');
    INSERT INTO organization (id,name,slug,timezone,currency) VALUES ('a','Alpha','alpha','UTC','USD'), ('b','Beta','beta','UTC','USD');
    INSERT INTO organization_member (id,organization_id,user_id,role,status) VALUES ('m-a','a','owner','OWNER','ACTIVE'), ('m-ad','a','admin','ADMIN','ACTIVE'), ('m-d','a','dispatcher','DISPATCHER','ACTIVE'), ('m-s','a','suspended','ADMIN','SUSPENDED'), ('m-b','b','other','OWNER','ACTIVE');
    INSERT INTO customer (id,organization_id,name,phone,notes) VALUES ('c-a','a','Customer A','123','PRIVATE CUSTOMER NOTE'), ('c-hidden','a','Same org other customer','456',null), ('c-b','b','Foreign customer','789',null);
    INSERT INTO service_request (id,organization_id,customer_id,title,description,created_by,status) VALUES
      ('r-a','a','c-a','Own request','PRIVATE DESCRIPTION','owner','ACCEPTED'), ('r-draft','a','c-a','Own other request',null,'owner','ACCEPTED'), ('r-hidden','a','c-hidden','Other request',null,'owner','ACCEPTED'), ('r-b','b','c-b','Foreign request',null,'other','ACCEPTED'), ('r-active','a','c-a','Active job request',null,'owner','ACCEPTED'), ('r-mismatch','a','c-hidden','Mismatched request',null,'owner','ACCEPTED');
    INSERT INTO job (id,organization_id,customer_id,request_id,title,description,completion_summary,created_by,status, scheduled_start) VALUES
      ('j-a','a','c-a','r-a','PRIVATE JOB TITLE','PRIVATE JOB DESCRIPTION','PRIVATE SUMMARY','owner','COMPLETED',now()), ('j-draft','a','c-a','r-draft','Draft',null,null,'owner','DRAFT',now()), ('j-hidden','a','c-hidden','r-hidden','Other',null,null,'owner','COMPLETED',now()), ('j-b','b','c-b','r-b','Foreign',null,null,'other','COMPLETED',now()), ('j-active','a','c-a','r-active','Active',null,null,'owner','IN_PROGRESS',now()), ('j-mismatch','a','c-a','r-mismatch','Wrong ownership',null,null,'owner','COMPLETED',now());
    INSERT INTO invoice (id,organization_id,customer_id,job_id,invoice_number,status,subtotal,total,amount_due,currency,created_by) VALUES
      ('i-a','a','c-a','j-a','INV-A','SENT',100,100,100,'USD','owner'), ('i-draft','a','c-a','j-active','INV-DRAFT','DRAFT',100,100,100,'USD','owner'), ('i-void','a','c-a','j-a','INV-VOID','VOID',100,100,100,'USD','owner'), ('i-hidden','a','c-hidden','j-hidden','INV-HIDDEN','SENT',100,100,100,'USD','owner'), ('i-b','b','c-b','j-b','INV-B','SENT',100,100,100,'USD','other'), ('i-mismatch','a','c-a','j-mismatch','INV-MISMATCH','SENT',100,100,100,'USD','owner');
    INSERT INTO invoice_item (id,invoice_id,type,description,quantity,unit_price,amount) VALUES ('item-a','i-a','LABOR','Repair labor',1,100,100), ('item-b','i-b','LABOR','Foreign labor',1,100,100);
    INSERT INTO customer_follow_up (id,organization_id,customer_id,job_id,type,status,due_at,created_by) VALUES ('f-a','a','c-a','j-a','FEEDBACK','PENDING',now(),'owner'), ('f-hidden','a','c-hidden','j-hidden','FEEDBACK','PENDING',now(),'owner');
  `);
});

afterAll(async () => {
  await app?.close();
  await pg.close();
});
const server = () => app.getHttpServer();
const links = (customerId = 'c-a') => `/customers/${customerId}/portal-links`;
async function issue(customerId = 'c-a', actor = 'owner', org = 'a') {
  const result = await request(server())
    .post(links(customerId))
    .set('Cookie', `session=${actor}`)
    .set('x-organization-id', org)
    .send({ expiresInDays: 7 })
    .expect(201);
  return {
    id: result.body.id as string,
    token: new URL(result.body.url).hash.slice(1),
    url: result.body.url as string,
  };
}

describe('customer portal service with migrated database', () => {
  it('limits projections to token ownership, including associated job and invoice ownership', async () => {
    const link = await service.issue('owner', 'a', 'c-a', { expiresInDays: 7 });
    const auth = `Bearer ${new URL(link.url).hash.slice(1)}`;
    const result = await service.overview(auth);
    expect(result.requests.map((row) => row.id).sort()).toEqual([
      'r-a',
      'r-active',
      'r-draft',
    ]);
    expect(result.jobs.map((row) => row.id).sort()).toEqual([
      'j-a',
      'j-active',
    ]);
    expect(result.invoices.map((row) => row.id)).toEqual(['i-a']);
    expect(result.invoices[0]?.items).toEqual([
      {
        description: 'Repair labor',
        quantity: '1.00',
        unitPrice: '100.00',
        amount: '100.00',
      },
    ]);
    expect(JSON.stringify(result)).not.toMatch(
      /PRIVATE|Foreign|organizationId|customerId|createdBy|tokenHash|INV-DRAFT|INV-VOID/,
    );
    const stored = await pg.query<{ token_hash: string }>(
      'SELECT token_hash FROM customer_portal_access',
    );
    expect(stored.rows[0]?.token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(
      JSON.stringify(await service.list('admin', 'a', 'c-a')),
    ).not.toContain(stored.rows[0]!.token_hash);
  });

  it('checks permissions, expiry, revocation and inactivity for every operation', async () => {
    await expect(service.overview(undefined)).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      service.overview(`Bearer ${'x'.repeat(43)}`),
    ).rejects.toMatchObject({ status: 401 });
    for (const actor of ['dispatcher', 'suspended', 'other'])
      await expect(
        service.issue(actor, 'a', 'c-a', { expiresInDays: 7 }),
      ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.issue('owner', 'a', 'c-b', { expiresInDays: 7 }),
    ).rejects.toMatchObject({ status: 404 });
    const link = await service.issue('owner', 'a', 'c-a', { expiresInDays: 7 });
    const auth = `Bearer ${new URL(link.url).hash.slice(1)}`;
    const reject = async () => {
      await expect(service.overview(auth)).rejects.toMatchObject({
        status: 401,
      });
      await expect(service.submitRequest(auth, payload)).rejects.toMatchObject({
        status: 401,
      });
      await expect(
        service.submitFeedback(auth, 'j-a', { rating: 5 }),
      ).rejects.toMatchObject({ status: 401 });
    };
    await expect(
      service.revoke('owner', 'a', 'c-hidden', link.id),
    ).rejects.toMatchObject({ status: 404 });
    await pg.query(
      "UPDATE customer_portal_access SET organization_id='b' WHERE id=$1",
      [link.id],
    );
    await reject();
    await pg.query(
      "UPDATE customer_portal_access SET organization_id='a' WHERE id=$1",
      [link.id],
    );
    await pg.query(
      "UPDATE customer_portal_access SET expires_at = now() - interval '1 second' WHERE id=$1",
      [link.id],
    );
    await reject();
    await pg.query(
      "UPDATE customer_portal_access SET expires_at = now() + interval '1 day' WHERE id=$1",
      [link.id],
    );
    await pg.exec("UPDATE customer SET status='INACTIVE' WHERE id='c-a'");
    await reject();
    await pg.exec("UPDATE customer SET status='ACTIVE' WHERE id='c-a'");
    await service.revoke('owner', 'a', 'c-a', link.id);
    await reject();
  });

  it('creates customer intake and accepts one feedback response per completed owned job', async () => {
    const link = await service.issue('owner', 'a', 'c-a', { expiresInDays: 7 });
    const auth = `Bearer ${new URL(link.url).hash.slice(1)}`;
    expect(await validate(plainToInstance(PortalRequestDto, payload))).toEqual(
      [],
    );
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        { ...payload, customerId: 'c-b', status: 'ACCEPTED' },
        { type: 'body', metatype: PortalRequestDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await validate(
        plainToInstance(PortalRequestDto, {
          ...payload,
          preferredDate: '2027-02-30',
        }),
      ),
    ).not.toHaveLength(0);
    const { id } = await service.submitRequest(auth, payload);
    const row = await pg.query(
      'SELECT organization_id,customer_id,status,created_by,service_address FROM service_request WHERE id=$1',
      [id],
    );
    expect(row.rows[0]).toEqual({
      organization_id: 'a',
      customer_id: 'c-a',
      status: 'NEW',
      created_by: null,
      service_address: payload.serviceAddress,
    });
    for (const jobId of ['j-hidden', 'j-b', 'j-draft', 'j-mismatch'])
      await expect(
        service.submitFeedback(auth, jobId, { rating: 5 }),
      ).rejects.toMatchObject({ status: 404 });
    await expect(
      service.submitFeedback(auth, 'j-active', { rating: 5 }),
    ).rejects.toMatchObject({ status: 409 });
    await service.submitFeedback(auth, 'j-a', {
      rating: 5,
      comment: 'Great service',
    });
    await expect(
      service.submitFeedback(auth, 'j-a', { rating: 4 }),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (await service.overview(auth)).jobs.find((row) => row.id === 'j-a')
        ?.feedbackSubmitted,
    ).toBe(true);
    expect((await service.list('owner', 'a', 'c-a')).feedback).toEqual([
      expect.objectContaining({
        jobId: 'j-a',
        rating: 5,
        comment: 'Great service',
      }),
    ]);
    expect(
      (await pg.query('SELECT id,status FROM customer_follow_up ORDER BY id'))
        .rows,
    ).toEqual([
      { id: 'f-a', status: 'COMPLETED' },
      { id: 'f-hidden', status: 'PENDING' },
    ]);
  });
});

describe('customer portal access and tenant isolation', () => {
  it('stores only the hash, returns the secret once, and verifies staff membership', async () => {
    const { token } = await issue();
    const stored = await pg.query<{ token_hash: string }>(
      'SELECT token_hash FROM customer_portal_access',
    );
    expect(stored.rows[0]?.token_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.rows[0]?.token_hash).not.toContain(token);
    const list = await request(server())
      .get(links())
      .set('Cookie', 'session=admin')
      .set('x-organization-id', 'a')
      .expect(200);
    expect(JSON.stringify(list.body)).not.toContain(token);
    expect(JSON.stringify(list.body)).not.toContain('tokenHash');
    expect(list.headers['cache-control']).toBe('no-store');
    await request(server())
      .get(links())
      .set('Authorization', `Bearer ${token}`)
      .set('x-organization-id', 'a')
      .expect(401);
    for (const actor of ['dispatcher', 'suspended', 'other']) {
      await request(server())
        .post(links())
        .set('Cookie', `session=${actor}`)
        .set('x-organization-id', 'a')
        .send({ expiresInDays: 7 })
        .expect(403);
    }
    await request(server())
      .post(links('c-b'))
      .set('Cookie', 'session=owner')
      .set('x-organization-id', 'a')
      .send({ expiresInDays: 7 })
      .expect(404);
  });

  it('returns only explicitly customer-owned records and safe fields, ignoring tenant headers', async () => {
    const { token } = await issue();
    const response = await request(server())
      .get('/portal')
      .set('Authorization', `Bearer ${token}`)
      .set('x-organization-id', 'b')
      .expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(
      response.body.requests.map((row: { id: string }) => row.id).sort(),
    ).toEqual(['r-a', 'r-active', 'r-draft']);
    expect(
      response.body.jobs.map((row: { id: string }) => row.id).sort(),
    ).toEqual(['j-a', 'j-active']);
    expect(response.body.invoices.map((row: { id: string }) => row.id)).toEqual(
      ['i-a'],
    );
    expect(response.body.invoices[0].items).toEqual([
      {
        description: 'Repair labor',
        quantity: '1.00',
        unitPrice: '100.00',
        amount: '100.00',
      },
    ]);
    const serialized = JSON.stringify(response.body);
    for (const secret of [
      'PRIVATE',
      'Foreign',
      'organizationId',
      'customerId',
      'createdBy',
      'tokenHash',
      'transactionId',
      'INV-DRAFT',
      'INV-VOID',
    ])
      expect(serialized).not.toContain(secret);
  });

  it('rejects missing, expired, revoked and inactive access for all portal operations', async () => {
    await request(server()).get('/portal').expect(401);
    const reject = async (token: string) => {
      const auth = `Bearer ${token}`;
      await request(server())
        .get('/portal')
        .set('Authorization', auth)
        .expect(401);
      await request(server())
        .post('/portal/requests')
        .set('Authorization', auth)
        .send(payload)
        .expect(401);
      await request(server())
        .post('/portal/jobs/j-a/feedback')
        .set('Authorization', auth)
        .send({ rating: 5 })
        .expect(401);
    };
    await reject('x'.repeat(43));
    const expired = await issue();
    await pg.query(
      "UPDATE customer_portal_access SET expires_at = now() - interval '1 second' WHERE id = $1",
      [expired.id],
    );
    await reject(expired.token);
    const revoked = await issue();
    await request(server())
      .delete(`${links('c-hidden')}/${revoked.id}`)
      .set('Cookie', 'session=owner')
      .set('x-organization-id', 'a')
      .expect(404);
    await request(server())
      .delete(`${links()}/${revoked.id}`)
      .set('Cookie', 'session=owner')
      .set('x-organization-id', 'a')
      .expect(200);
    await reject(revoked.token);
    const inactive = await issue();
    await pg.exec("UPDATE customer SET status = 'INACTIVE' WHERE id = 'c-a'");
    await reject(inactive.token);
  });

  it('creates a normal NEW request owned by the token and validates all input', async () => {
    const { token } = await issue();
    const auth = `Bearer ${token}`;
    for (const patch of [
      { customerId: 'c-b' },
      { organizationId: 'b' },
      { status: 'ACCEPTED' },
      { description: ' ' },
      { preferredDate: '2027-02-30' },
      { preferredTime: '25:00' },
    ]) {
      await request(server())
        .post('/portal/requests')
        .set('Authorization', auth)
        .send({ ...payload, ...patch })
        .expect(400);
    }
    const created = await request(server())
      .post('/portal/requests')
      .set('Authorization', auth)
      .send(payload)
      .expect(201);
    const rows = await pg.query(
      'SELECT organization_id,customer_id,title,description,service_address,created_by,source,status,preferred_time FROM service_request WHERE id=$1',
      [created.body.id],
    );
    expect(rows.rows[0]).toEqual({
      organization_id: 'a',
      customer_id: 'c-a',
      title: payload.title,
      description: payload.description,
      service_address: payload.serviceAddress,
      created_by: null,
      source: 'WEBSITE',
      status: 'NEW',
      preferred_time: '10:30',
    });
  });

  it('accepts feedback once for owned completed jobs and completes only their existing feedback follow-up', async () => {
    const { token } = await issue();
    const auth = `Bearer ${token}`;
    for (const id of ['j-hidden', 'j-b', 'j-draft', 'j-mismatch'])
      await request(server())
        .post(`/portal/jobs/${id}/feedback`)
        .set('Authorization', auth)
        .send({ rating: 5 })
        .expect(404);
    await request(server())
      .post('/portal/jobs/j-active/feedback')
      .set('Authorization', auth)
      .send({ rating: 5 })
      .expect(409);
    await request(server())
      .post('/portal/jobs/j-a/feedback')
      .set('Authorization', auth)
      .send({ rating: 6 })
      .expect(400);
    await request(server())
      .post('/portal/jobs/j-a/feedback')
      .set('Authorization', auth)
      .send({ rating: 5, comment: 'Great service' })
      .expect(201);
    await request(server())
      .post('/portal/jobs/j-a/feedback')
      .set('Authorization', auth)
      .send({ rating: 3 })
      .expect(409);
    const followups = await pg.query(
      'SELECT id,status FROM customer_follow_up ORDER BY id',
    );
    expect(followups.rows).toEqual([
      { id: 'f-a', status: 'COMPLETED' },
      { id: 'f-hidden', status: 'PENDING' },
    ]);
    const result = await request(server())
      .get(links())
      .set('Cookie', 'session=owner')
      .set('x-organization-id', 'a')
      .expect(200);
    expect(result.body.feedback).toEqual([
      expect.objectContaining({
        jobId: 'j-a',
        rating: 5,
        comment: 'Great service',
      }),
    ]);
  });
});

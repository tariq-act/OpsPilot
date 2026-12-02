# Customer Portal

The customer portal lives at `/portal`, outside the authenticated dashboard.
An active organization owner or admin can issue and revoke links from a customer’s detail page. Select an expiry of 1–30 days and copy the link when it is generated. The link is a bearer credential; verify the intended customer and share it privately. The secret is returned once and is not recoverable from the link history.

## Local verification

Use the repository's normal local database and demo data. Apply migrations to the intended **local** database first (do not accidentally migrate a hosted database):

```sh
bun run db:up
DATABASE_URL=postgresql://opspilot:opspilot@127.0.0.1:5433/opspilot bun run --filter=api db:migrate
bun run dev
```

1. Sign in as an owner/admin, open an active customer, and generate a 7-day link. Copy it to a private browser window; no OpsPilot account is required there.
2. Submit a service request with an address and preferred date/time. In the dashboard's existing service request list, verify it appears as `NEW` with source `WEBSITE`. The address is request-specific and does not change the customer record. When creating a job, the requested address is the default unless staff supply another location.
3. Accept the request, create a job, schedule it, and confirm it using the existing workflow. Refresh the portal (or wait for its periodic refresh) to view its status and appointment window. A preferred appointment is not a confirmed booking.
4. Complete the job and send an invoice through the dashboard. Verify totals, items, paid amount, and balance in the portal. Draft/void invoices and draft jobs are intentionally hidden. Staff payment records update the existing invoice balance.
5. Submit feedback for the completed job. Verify it appears on the customer detail page and any existing pending/scheduled feedback follow-up for that same job is completed. A second submission for the job is rejected.
6. Revoke the link and refresh the private window. Requests must fail with 401. Test with a second customer and a second organization to verify records never mix. Deactivating a customer also blocks portal access.

## API

Customer calls use `Authorization: Bearer <portal-token>` with no Better Auth cookies or organization header. The customer and organization are determined exclusively server-side.

| Method | Path                                      | Purpose                                                 |
| ------ | ----------------------------------------- | ------------------------------------------------------- |
| GET    | `/portal`                                 | Customer-safe request, job, and issued invoice overview |
| POST   | `/portal/requests`                        | Submit an intake request                                |
| POST   | `/portal/jobs/:jobId/feedback`            | Submit a rating (1–5) and optional comment              |
| GET    | `/customers/:customerId/portal-links`     | Staff access history and submitted feedback             |
| POST   | `/customers/:customerId/portal-links`     | Staff issue a link (`expiresInDays: 1–30`)              |
| DELETE | `/customers/:customerId/portal-links/:id` | Staff revoke a link                                     |

Staff management endpoints require the existing Better Auth session and organization header, active owner/admin membership, and customer ownership. Customer overview uses explicit field projections, never exposes internal notes, job summaries, photos, technician profiles, transaction references, or organization details. Customer-submitted requests have no fabricated internal user identity; the access record provides provenance. Feedback is unique per job and stored separately from internal follow-up notes.

## Deployment and limitations

- Configure `WEB_ORIGIN` to the real HTTPS web origin and `NEXT_PUBLIC_API_URL` to the HTTPS API origin in production. Links use a URL fragment so the token is not sent in the initial page request, and the browser removes it after loading. Access remains in memory; reopening the original link is required after reloading or closing the page.
- Tokens use 256 bits of randomness; only their SHA-256 digest is stored. Every operation validates scope, expiry, revocation, active customer status, and ownership. Portal requests and management responses are marked `no-store`.
- Existing notification infrastructure has development-only delivery adapters. Staff share links manually; no fake delivery or payment link is generated. Existing job and invoice notifications remain unchanged, and feedback completes existing applicable follow-ups. No online payment gateway or stored checkout URL exists in the current system.
- For production, apply deployment-level request rate limits and keep request authorization headers out of proxy and telemetry logs. Do not share links in public channels.

// Swagger docs START
/**
 * Swagger documentation setup. Registers /docs and /docs-json.
 * Business routes and authorization are defined outside this file.
 */
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';

export function isSwaggerEnabled(): boolean {
  if (process.env.SWAGGER_ENABLED === 'true') return true;
  if (process.env.SWAGGER_ENABLED === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

export function setupSwagger(app: INestApplication): void {
  if (!isSwaggerEnabled()) return;

  const port = process.env.PORT ?? '3000';
  const config = new DocumentBuilder()
    .setTitle('OpsPilot')
    .setDescription(
      'Operations tracker HTTP API. Authenticated routes require the Better Auth session cookie `better-auth.session_token`. When the API is served over HTTPS, the cookie name is `__Secure-better-auth.session_token`. Better Auth routes under `/api/auth` are not part of this document.',
    )
    .setVersion('0.0.1')
    .addServer(`http://localhost:${port}`, 'Local API')
    .addCookieAuth('better-auth.session_token', {
      type: 'apiKey',
      in: 'cookie',
      description:
        'Better Auth session cookie. Over HTTPS the name is `__Secure-better-auth.session_token`.',
    })
    .addTag('App', 'Process greeting')
    .addTag('Health', 'Process and database readiness')
    .addTag('Auth', 'Email and password signup and login')
    .addTag('Organizations', 'Business organizations and team membership')
    .addTag('Invitations', 'Accept a team invitation')
    .addTag('Customers', 'Organization customer records')
    .addTag(
      'Customer Portal',
      'Customer-scoped self-service using expiring access links',
    )
    .addTag('Customer Portal Access', 'Owner/admin customer link management')
    .addTag('Service Requests', 'Customer service request intake')
    .addTag(
      'Jobs',
      'Operational jobs: create, schedule, assign, execute, and complete',
    )
    .addTag('Technicians', 'Organization technician profiles')
    .addTag(
      'Invoices',
      'Invoices for completed jobs: create, send, void, and list',
    )
    .addTag(
      'Payments',
      'Manual payment recording, listing, and refunds against invoices',
    )
    .addTag(
      'Notifications',
      'Customer notification history and failed-delivery retries',
    )
    .addTag(
      'Follow-ups',
      'Post-service feedback and maintenance reminder follow-ups',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    customSiteTitle: 'OpsPilot API',
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
}
// Swagger docs END

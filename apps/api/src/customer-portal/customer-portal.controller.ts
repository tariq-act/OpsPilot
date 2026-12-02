import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AllowAnonymous,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { OrganizationId } from '../common/organization-id.decorator.js';
import { ApiSession } from '../swagger/api-session.decorator.js';
import {
  CreatePortalLinkDto,
  PortalFeedbackDto,
  PortalRequestDto,
} from './customer-portal.dto.js';
import { CustomerPortalService } from './customer-portal.service.js';

@ApiTags('Customer Portal')
@ApiHeader({
  name: 'Authorization',
  required: true,
  description:
    'Bearer customer portal access token (not a Better Auth session).',
})
@ApiUnauthorizedResponse({
  description: 'Missing, expired, revoked or invalid portal access.',
})
@Controller('portal')
export class CustomerPortalController {
  constructor(private readonly service: CustomerPortalService) {}

  @AllowAnonymous()
  @Get()
  @ApiOperation({ summary: 'Get the customer-scoped portal overview' })
  @Header('Cache-Control', 'no-store')
  overview(@Headers('authorization') authorization?: string) {
    return this.service.overview(authorization);
  }

  @AllowAnonymous()
  @Post('requests')
  @ApiOperation({
    summary: 'Create a customer service request for staff review',
  })
  @Header('Cache-Control', 'no-store')
  submitRequest(
    @Headers('authorization') authorization: string | undefined,
    @Body() dto: PortalRequestDto,
  ) {
    return this.service.submitRequest(authorization, dto);
  }

  @AllowAnonymous()
  @Post('jobs/:jobId/feedback')
  @ApiOperation({ summary: 'Submit feedback once for an owned completed job' })
  @Header('Cache-Control', 'no-store')
  submitFeedback(
    @Headers('authorization') authorization: string | undefined,
    @Param('jobId') jobId: string,
    @Body() dto: PortalFeedbackDto,
  ) {
    return this.service.submitFeedback(authorization, jobId, dto);
  }
}

@ApiTags('Customer Portal Access')
@ApiSession()
@ApiHeader({
  name: 'x-organization-id',
  required: true,
  description: 'Active organization context for an owner or admin.',
})
@Controller('customers/:customerId/portal-links')
export class CustomerPortalAccessController {
  constructor(private readonly service: CustomerPortalService) {}

  @Get()
  @ApiOperation({
    summary: 'List customer access links and feedback without secrets',
  })
  @Header('Cache-Control', 'no-store')
  list(
    @Session() session: UserSession,
    @OrganizationId() org: string,
    @Param('customerId') customerId: string,
  ) {
    return this.service.list(session.user.id, org, customerId);
  }

  @Post()
  @ApiOperation({
    summary: 'Issue a customer portal access link; the secret is returned once',
  })
  @Header('Cache-Control', 'no-store')
  issue(
    @Session() session: UserSession,
    @OrganizationId() org: string,
    @Param('customerId') customerId: string,
    @Body() dto: CreatePortalLinkDto,
  ) {
    return this.service.issue(session.user.id, org, customerId, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Revoke a customer portal access link' })
  @Header('Cache-Control', 'no-store')
  revoke(
    @Session() session: UserSession,
    @OrganizationId() org: string,
    @Param('customerId') customerId: string,
    @Param('id') id: string,
  ) {
    return this.service.revoke(session.user.id, org, customerId, id);
  }
}

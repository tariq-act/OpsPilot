import { Module } from '@nestjs/common';
import {
  CustomerPortalAccessController,
  CustomerPortalController,
} from './customer-portal.controller.js';
import { CustomerPortalService } from './customer-portal.service.js';

@Module({
  controllers: [CustomerPortalController, CustomerPortalAccessController],
  providers: [CustomerPortalService],
})
export class CustomerPortalModule {}

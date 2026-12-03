import { Controller, Get, Post, Put, Body, Param, Query, UseGuards, Inject } from '@nestjs/common';
import { PartnersService } from './partners.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api')
@UseGuards(TenantGuard)
export class PartnersController {
  constructor(@Inject(PartnersService) private readonly partnersService: PartnersService) {}

  @Get('customers/search')
  async searchCustomers(@CurrentTenant() tenant: string, @Query('q') query: string) {
    return this.partnersService.searchCustomers(tenant, query || '');
  }

  @Get('customers')
  async getCustomers(@CurrentTenant() tenant: string) {
    return this.partnersService.getCustomers(tenant);
  }

  @Get('customers/:id/history')
  async getCustomerHistory(@CurrentTenant() tenant: string, @Param('id') customerId: string) {
    return this.partnersService.getCustomerHistory(tenant, customerId);
  }

  @Post('customers')
  async createCustomer(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.partnersService.createCustomer(tenant, body);
  }

  @Put('customers/:id')
  async updateCustomer(
    @CurrentTenant() tenant: string,
    @Param('id') customerId: string,
    @Body() body: any
  ) {
    return this.partnersService.updateCustomer(tenant, customerId, body);
  }

  @Post('customers/:id/convert-walkin')
  async convertWalkin(
    @CurrentTenant() tenant: string,
    @Param('id') customerId: string,
    @Body() body: any
  ) {
    return this.partnersService.convertWalkinCustomer(tenant, customerId, body);
  }

  @Post('customers/:id/settle')
  async settleCustomerBalance(
    @CurrentTenant() tenant: string,
    @Param('id') customerId: string,
    @Body() body: any
  ) {
    return this.partnersService.recordCustomerPayment(tenant, customerId, body);
  }

  @Post('customers/:id/payments')
  async recordCustomerPayment(
    @CurrentTenant() tenant: string,
    @Param('id') customerId: string,
    @Body() body: any
  ) {
    return this.partnersService.recordCustomerPayment(tenant, customerId, body);
  }

  @Get('doctors/search')
  async searchDoctors(@CurrentTenant() tenant: string, @Query('q') query: string) {
    return this.partnersService.searchDoctors(tenant, query || '');
  }

  @Get('doctors')
  async getDoctors(@CurrentTenant() tenant: string) {
    return this.partnersService.getDoctors(tenant);
  }

  @Post('doctors')
  async createDoctor(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.partnersService.createDoctor(tenant, body);
  }

  @Get('suppliers')
  async getSuppliers(@CurrentTenant() tenant: string) {
    return this.partnersService.getSuppliers(tenant);
  }

  @Post('suppliers')
  async createSupplier(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.partnersService.createSupplier(tenant, body);
  }

  @Get('suppliers/payments')
  async getSupplierPayments(@CurrentTenant() tenant: string) {
    return this.partnersService.getSupplierPayments(tenant);
  }

  @Post('suppliers/:id/payments')
  async recordSupplierPayment(
    @CurrentTenant() tenant: string,
    @Param('id') supplierId: string,
    @Body() body: any
  ) {
    return this.partnersService.recordSupplierPayment(tenant, supplierId, body);
  }
}

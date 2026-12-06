import { Controller, Post, Get, Delete, Body, Param, Query, UseGuards, Inject } from '@nestjs/common';
import { PosService } from './pos.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api')
@UseGuards(TenantGuard)
export class PosController {
  constructor(@Inject(PosService) private readonly posService: PosService) {}

  @Get('pos/search')
  async search(@CurrentTenant() tenant: string, @Query('q') q: string) {
    return this.posService.searchMedicines(tenant, q || '');
  }

  @Post('pos/checkout')
  async checkout(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.posService.checkout(tenant, body);
  }

  @Get('invoices')
  async getInvoices(@CurrentTenant() tenant: string) {
    return this.posService.getInvoices(tenant);
  }

  @Get('sales/returns')
  async getReturns(@CurrentTenant() tenant: string) {
    return this.posService.getReturns(tenant);
  }

  @Post('sales/return')
  async processReturnByBody(
    @CurrentTenant() tenant: string,
    @Body() body: any
  ) {
    return this.posService.processReturn(tenant, body?.invoiceNumber || '', body);
  }

  @Post('sales/return/:invoiceNumber')
  async processReturn(
    @CurrentTenant() tenant: string,
    @Param('invoiceNumber') invoiceNumber: string,
    @Body() body: any
  ) {
    return this.posService.processReturn(tenant, invoiceNumber, body);
  }

  @Post('pos/hold')
  async holdBill(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.posService.holdBill(tenant, body);
  }

  @Get('pos/held')
  async getHeldBills(@CurrentTenant() tenant: string) {
    return this.posService.getHeldBills(tenant);
  }

  @Delete('pos/held/:id')
  async deleteHeldBill(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.posService.deleteHeldBill(tenant, id);
  }
}

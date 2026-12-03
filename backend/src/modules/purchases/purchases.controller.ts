import { Controller, Get, Post, Patch, Param, Body, UseGuards, Inject } from '@nestjs/common';
import { PurchasesService } from './purchases.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api')
@UseGuards(TenantGuard)
export class PurchasesController {
  constructor(@Inject(PurchasesService) private readonly purchasesService: PurchasesService) {}

  @Get('purchases')
  async getPurchases(@CurrentTenant() tenant: string) {
    return this.purchasesService.getPurchases(tenant);
  }

  @Post('purchases')
  async createPurchase(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.purchasesService.createPurchase(tenant, body);
  }

  @Patch('purchases/:id/payment')
  async markPurchasePaid(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.purchasesService.markPurchasePaid(tenant, id, body);
  }

  @Get('purchase-orders')
  async getPurchaseOrders(@CurrentTenant() tenant: string) {
    return this.purchasesService.getPurchaseOrders(tenant);
  }

  @Post('purchase-orders')
  async createPurchaseOrder(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.purchasesService.createPurchaseOrder(tenant, body);
  }

  @Post('purchase-orders/:id/dispatch')
  async dispatchPurchaseOrder(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.purchasesService.dispatchPurchaseOrder(tenant, id, body);
  }

  @Post('purchase-orders/:id/inward')
  async inwardPurchaseOrder(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.purchasesService.inwardPurchaseOrder(tenant, id, body);
  }
}

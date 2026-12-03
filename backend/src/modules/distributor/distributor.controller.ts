import { Controller, Get, Post, Put, Body, Param, Query, Headers, HttpCode, HttpStatus, Inject, UseGuards } from '@nestjs/common';
import { DistributorService } from './distributor.service';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { Public } from '../../common/decorators/public.decorator';

@Controller('api/distributor')
@UseGuards(TenantGuard)
export class DistributorController {
  constructor(
    @Inject(DistributorService) private readonly distributorService: DistributorService
  ) {}

  private getEffectiveTenant(headerTid?: string, queryTid?: string): string {
    return headerTid || queryTid || 'TNT-WHOL-2665';
  }

  // 1. Profile & Registration
  @Get('profile')
  async getProfile(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getProfile(tid);
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async registerDistributor(@Body() dto: any) {
    return this.distributorService.registerDistributor(dto);
  }

  // 2. Comprehensive Distributor Dashboard KPIs
  @Get('dashboard')
  async getDashboard(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getDashboard(tid);
  }

  // 3. Product Master & Wholesale Catalog
  @Get('products')
  async getProducts(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Query('search') search: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getWholesaleProducts(tid, search);
  }

  @Put('products/:id')
  async updateProduct(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') productId: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.updateWholesaleProduct(tid, productId, body);
  }

  // 4. Retailer Network & Connections
  @Get('retailers')
  async getConnectedRetailers(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getConnectedRetailers(tid);
  }

  @Get('retailers/search')
  async searchRetailers(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Query('q') q: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.searchRetailersForConnection(tid, q);
  }

  @Post('retailers/connect')
  @HttpCode(HttpStatus.OK)
  async connectRetailer(
    @Headers('x-tenant-id') headerTid: string,
    @Body() body: { distributorTenantId?: string; retailerTenantId: string; creditLimit?: number; creditDays?: number }
  ) {
    const distId = body.distributorTenantId || headerTid || 'TNT-WHOL-2665';
    return this.distributorService.connectRetailer(distId, body.retailerTenantId, body.creditLimit, body.creditDays);
  }

  @Post('retailers/register')
  @HttpCode(HttpStatus.CREATED)
  async registerChemistPartner(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.registerChemistPartner(tid, body);
  }

  @Get('retailers/:id/history')
  async getRetailerHistory(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') retailerId: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getRetailerHistory(tid, retailerId);
  }

  @Get('retailers/:id/khatabook')
  async getRetailerKhatabook(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') retailerId: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getRetailerKhatabook(tid, retailerId);
  }

  @Post('retailers/:id/payments')
  @HttpCode(HttpStatus.OK)
  async recordRetailerPayment(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') retailerId: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.recordRetailerPayment(tid, retailerId, body);
  }

  @Get('connection-requests')
  async getConnectionRequests(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getConnectionRequests(tid);
  }

  @Post('connection-requests/:id/accept')
  @HttpCode(HttpStatus.OK)
  async acceptConnectionRequest(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') reqId: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.respondConnectionRequest(tid, reqId, 'ACTIVE', body);
  }

  @Post('connection-requests/:id/reject')
  @HttpCode(HttpStatus.OK)
  async rejectConnectionRequest(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') reqId: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.respondConnectionRequest(tid, reqId, 'REJECTED', {});
  }

  @Get('connections')
  async getRetailerConnections(@Headers('x-tenant-id') headerTid: string, @Query('tenantId') queryTid: string) {
    const tid = headerTid || queryTid || 'TNT-RETAIL-001';
    return this.distributorService.getRetailerSideConnections(tid);
  }

  @Post('connect')
  @HttpCode(HttpStatus.OK)
  async connectRetailerToDistributor(@Headers('x-tenant-id') headerTid: string, @Body() body: any) {
    const retId = headerTid || body.retailerTenantId || 'TNT-RETAIL-001';
    return this.distributorService.connectRetailerByCode(retId, body);
  }

  // 5. Orders Lifecycle
  @Get('orders')
  async getOrders(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Query('status') status: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getOrders(tid, status);
  }

  @Put('orders/:id/status')
  async updateOrderStatus(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') orderId: string,
    @Body() body: { status: string; rejectionReason?: string; [key: string]: any }
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.updateOrderStatus(tid, orderId, body.status, body);
  }

  @Post('orders/:id/dispatch')
  @HttpCode(HttpStatus.OK)
  async dispatchOrder(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') orderId: string,
    @Body() body: { transporterName?: string; vehicleNumber?: string; lrNumber?: string }
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.updateOrderStatus(tid, orderId, 'DISPATCHED', body);
  }

  @Post('orders/:id/generate-invoice')
  @HttpCode(HttpStatus.OK)
  async generateInvoice(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Param('id') orderId: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.generateWholesaleInvoice(tid, orderId, body);
  }

  // 6. Warehouses, Salesmen & Schemes
  @Get('warehouses')
  async getWarehouses(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getWarehouses(tid);
  }

  @Get('salesmen')
  async getSalesmen(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getSalesmen(tid);
  }

  @Get('schemes')
  async getSchemes(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getSchemes(tid);
  }

  // 7. Wholesale POS & Stock Transfer
  @Post('pos-bill')
  @HttpCode(HttpStatus.OK)
  async createWholesalePOSBill(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.createWholesalePOSBill(tid, body);
  }

  @Post('warehouse-transfer')
  @HttpCode(HttpStatus.OK)
  async transferWarehouseStock(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() body: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.transferWarehouseStock(tid, body);
  }

  // 8. Super Admin Distributor Oversight
  @Public()
  @Get('all')
  async getAllDistributors(@Query('status') status: string) {
    return this.distributorService.getAllDistributors(status);
  }

  @Public()
  @Put(':id/verification')
  async updateVerification(
    @Param('id') id: string,
    @Body() body: { status: string; verifiedBy?: string }
  ) {
    return this.distributorService.updateDistributorStatus(id, body.status, body.verifiedBy);
  }

  @Get(':id/catalog')
  async getCatalogForSupplier(@Param('id') id: string) {
    return this.distributorService.getCatalogBySupplierOrDistributor(id);
  }
}

@Controller('api/b2b/retailer')
export class RetailerB2BController {
  constructor(
    @Inject(DistributorService) private readonly distributorService: DistributorService
  ) {}

  private getEffectiveTenant(headerTid?: string, queryTid?: string): string {
    return headerTid || queryTid || 'TNT-RETAIL-001';
  }

  @Get('catalog')
  async getMarketplaceCatalog(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Query('distributorId') distId: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getRetailerMarketplaceCatalog(tid, distId);
  }

  @Get('orders')
  async getRetailerOrders(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.getRetailerB2BOrders(tid);
  }

  @Post('orders')
  @HttpCode(HttpStatus.CREATED)
  async placeOrder(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() orderData: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.placeRetailerB2BOrder(tid, orderData);
  }

  @Post('grn/verify')
  @HttpCode(HttpStatus.OK)
  async verifyGRN(
    @Headers('x-tenant-id') headerTid: string,
    @Query('tenantId') queryTid: string,
    @Body() grnData: any
  ) {
    const tid = this.getEffectiveTenant(headerTid, queryTid);
    return this.distributorService.verifyGRNAndInward(tid, grnData);
  }
}

import { Controller, Get, Post, Put, Patch, Delete, Body, Param, UseGuards, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { InventoryService } from './inventory.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api')
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly invService: InventoryService) {}

  @Post('tenant/import-master-medicine')
  @UseGuards(TenantGuard)
  @HttpCode(HttpStatus.CREATED)
  async importMasterMedicine(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.importMasterMedicine(tenant, body);
  }

  @Post('tenant/import-master-bulk')
  @UseGuards(TenantGuard)
  @HttpCode(HttpStatus.CREATED)
  async importMasterBulk(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.importMasterMedicinesBulk(tenant, body);
  }

  @Post('tenant/seed-default-catalog')
  @UseGuards(TenantGuard)
  @HttpCode(HttpStatus.OK)
  async syncDefaultCatalog(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.syncDefaultCatalogForTenant(tenant, body);
  }

  @Get('medicines')
  @UseGuards(TenantGuard)
  async getMedicines(@CurrentTenant() tenant: string) {
    return this.invService.getMedicines(tenant);
  }

  @Post('medicines')
  @UseGuards(TenantGuard)
  async createMedicine(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.createMedicine(tenant, body);
  }

  @Put('medicines/:id')
  @UseGuards(TenantGuard)
  async updateMedicine(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.invService.updateMedicine(tenant, id, body);
  }

  @Patch('medicines/:id')
  @UseGuards(TenantGuard)
  async patchMedicine(@CurrentTenant() tenant: string, @Param('id') id: string, @Body() body: any) {
    return this.invService.updateMedicine(tenant, id, body);
  }

  @Delete('medicines/:id')
  @UseGuards(TenantGuard)
  async deleteMedicine(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.invService.deleteMedicine(tenant, id);
  }

  @Get('batches')
  @UseGuards(TenantGuard)
  async getBatches(@CurrentTenant() tenant: string) {
    return this.invService.getBatches(tenant);
  }

  @Post('batches/quarantine/:id')
  @UseGuards(TenantGuard)
  async toggleQuarantine(@CurrentTenant() tenant: string, @Param('id') id: string) {
    return this.invService.toggleQuarantine(tenant, id);
  }

  @Get('inventory/dashboard-summary')
  @UseGuards(TenantGuard)
  async getDashboardSummary(@CurrentTenant() tenant: string) {
    return this.invService.getDashboardSummary(tenant);
  }

  @Post('inventory/adjust')
  @UseGuards(TenantGuard)
  async adjustStock(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.adjustStock(tenant, body);
  }

  @Post('inventory/transfer')
  @UseGuards(TenantGuard)
  async transferStock(@CurrentTenant() tenant: string, @Body() body: any) {
    return this.invService.transferStock(tenant, body);
  }
}

import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { SuperAdminModule } from './modules/superadmin/superadmin.module';
import { SubAdminModule } from './modules/subadmin/subadmin.module';
import { PosModule } from './modules/pos/pos.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { PurchasesModule } from './modules/purchases/purchases.module';
import { PartnersModule } from './modules/partners/partners.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { ComplianceModule } from './modules/compliance/compliance.module';
import { SyncModule } from './modules/sync/sync.module';
import { SectorsModule } from './modules/sectors/sectors.module';
import { BranchesModule } from './modules/branches/branches.module';
import { DistributorModule } from './modules/distributor/distributor.module';
import { SupportModule } from './modules/support/support.module';
import { AiModule } from './modules/ai/ai.module';
import { UpdatesModule } from './modules/updates/updates.module';
import { RealtimeMutationInterceptor } from './modules/sync/realtime-sync.interceptor';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    SuperAdminModule,
    SubAdminModule,
    PosModule,
    InventoryModule,
    PurchasesModule,
    PartnersModule,
    AccountsModule,
    ComplianceModule,
    SyncModule,
    SectorsModule,
    BranchesModule,
    DistributorModule,
    SupportModule,
    AiModule,
    UpdatesModule
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RealtimeMutationInterceptor
    }
  ]
})
export class AppModule {}

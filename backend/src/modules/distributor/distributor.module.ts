import { Module } from '@nestjs/common';
import { DistributorController, RetailerB2BController } from './distributor.controller';
import { DistributorService } from './distributor.service';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DistributorController, RetailerB2BController],
  providers: [DistributorService],
  exports: [DistributorService]
})
export class DistributorModule {}

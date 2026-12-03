import { Global, Module } from '@nestjs/common';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';
import { AccountingPostingService } from './accounting-posting.service';

@Global()
@Module({
  controllers: [AccountsController],
  providers: [AccountingPostingService, AccountsService],
  exports: [AccountingPostingService, AccountsService]
})
export class AccountsModule {}

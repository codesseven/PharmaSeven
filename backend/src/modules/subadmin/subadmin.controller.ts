import { Controller, Post, Get, Body, Param, UseGuards, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { SubAdminService } from './subadmin.service';
import { SubAdminGuard } from '../../common/guards/superadmin.guard';

@Controller('api/sub-admin')
export class SubAdminController {
  constructor(@Inject(SubAdminService) private readonly subAdminService: SubAdminService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: { email: string; password?: string }) {
    return this.subAdminService.subAdminLogin(body.email, body.password);
  }

  @Get('support-tickets')
  @UseGuards(new SubAdminGuard('SUPPORT_TICKETS_VIEW'))
  async getSupportTickets() {
    return this.subAdminService.getTickets();
  }

  @Get('tickets')
  @UseGuards(new SubAdminGuard('SUPPORT_TICKETS_VIEW'))
  async getTickets() {
    return this.subAdminService.getTickets();
  }

  @Post('support-tickets/reply/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('SUPPORT_TICKETS_RESOLVE'))
  async replyTicket(@Param('id') id: string, @Body() body: { replyText: string }) {
    return this.subAdminService.replyTicket(id, body.replyText);
  }

  @Post('tickets/:id/resolve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('SUPPORT_TICKETS_RESOLVE'))
  async resolveTicket(@Param('id') id: string, @Body() body: { replyText: string }) {
    return this.subAdminService.replyTicket(id, body.replyText);
  }

  @Get('payments')
  @UseGuards(new SubAdminGuard('PAYMENTS_VIEW'))
  async getPayments() {
    return this.subAdminService.getPayments();
  }

  @Post('payments/approve/:id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('PAYMENTS_APPROVE'))
  async approvePaymentAlt(@Param('id') id: string, @Body() body: any) {
    return this.subAdminService.approvePayment(id, body?.notes);
  }

  @Post('payments/:id/approve')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('PAYMENTS_APPROVE'))
  async approvePayment(@Param('id') id: string, @Body() body: any) {
    return this.subAdminService.approvePayment(id, body?.notes);
  }

  @Get('devices')
  @UseGuards(new SubAdminGuard('DEVICES_VIEW'))
  async getDevices() {
    return this.subAdminService.getDevices();
  }

  @Post('devices/:id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('DEVICES_REVOKE'))
  async updateDeviceStatus(@Param('id') id: string, @Body() body: { status: string }) {
    return this.subAdminService.updateDeviceStatus(id, body.status);
  }

  @Get('licenses')
  @UseGuards(new SubAdminGuard('LICENSES_VIEW'))
  async getLicenses() {
    return this.subAdminService.getLicenses();
  }

  @Post('licenses/:id/extend-trial')
  @HttpCode(HttpStatus.OK)
  @UseGuards(new SubAdminGuard('LICENSES_EXTEND'))
  async extendLicenseTrial(@Param('id') id: string, @Body() body: { days?: number }) {
    return this.subAdminService.extendLicenseTrial(id, body?.days || 7);
  }

  @Get('broadcasts')
  @UseGuards(new SubAdminGuard('BROADCAST_VIEW'))
  async getBroadcasts() {
    return [
      {
        id: 'BC-001',
        title: 'Central Drug Standard Update (Schedule H1 Verification)',
        message: 'All chemists must ensure patient phone number and doctor registration number are logged on Schedule H1 bills.',
        date: new Date().toISOString().slice(0, 10),
        priority: 'HIGH'
      }
    ];
  }
}

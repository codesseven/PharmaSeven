import { Controller, Post, Get, Put, Body, Query, Headers, UseGuards, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';

@Controller('api')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: { email?: string; identifier?: string; password?: string; role?: string }) {
    const id = body.identifier || body.email || '';
    return this.authService.tenantLogin(id, body.password, body.role);
  }

  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: { email?: string; identifier?: string }) {
    const id = body.identifier || body.email || '';
    return this.authService.forgotPassword(id);
  }

  @Post('tenant/login')
  @HttpCode(HttpStatus.OK)
  async tenantDeviceLogin(@Body() body: any) {
    return this.authService.tenantDeviceLogin(body);
  }

  @Post('tenant/payments/webhook')
  @HttpCode(HttpStatus.OK)
  async paymentWebhook(@Body() body: any, @Headers('x-codesseven-signature') signature?: string) {
    return this.authService.paymentWebhook(body, signature);
  }

  @Post('auth/2fa/verify')
  @UseGuards(TenantGuard)
  @HttpCode(HttpStatus.OK)
  async verify2FA(@Body() body: { code: string; email?: string }, @CurrentTenant() tenantCode: string) {
    return this.authService.verifyTwoFactorChallenge(tenantCode, body?.code, body?.email);
  }

  @Post('tenant/register')
  @HttpCode(HttpStatus.OK)
  async registerTenant(@Body() body: any) {
    const res = await this.authService.registerTenant(body);
    return {
      ...res,
      registrationSessionId: res.sessionId
    };
  }

  @Post('tenant/verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() body: { sessionId?: string; registrationSessionId?: string; otp: string }) {
    const sId = body.sessionId || body.registrationSessionId || '';
    return this.authService.verifyTenantRegistrationOtp(sId, body.otp);
  }

  @Post('tenant/register/verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyRegistrationOtp(@Body() body: { sessionId?: string; registrationSessionId?: string; otp: string }) {
    const sId = body.sessionId || body.registrationSessionId || '';
    return this.authService.verifyTenantRegistrationOtp(sId, body.otp);
  }

  @Get('tenant/profile')
  @UseGuards(TenantGuard)
  async getProfile(@CurrentTenant() tenantCode: string) {
    return this.authService.getStoreProfile(tenantCode);
  }

  @Put('tenant/profile')
  @UseGuards(TenantGuard)
  async updateProfile(@CurrentTenant() tenantCode: string, @Body() body: any) {
    return this.authService.updateStoreProfile(tenantCode, body);
  }
}

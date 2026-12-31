import { Controller, Post, Get, Put, Body, Query, Headers, Req, UseGuards, HttpCode, HttpStatus, Inject } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { Public } from '../../common/decorators/public.decorator';

@Controller('api')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: { email?: string; identifier?: string; password?: string; role?: string },
    @Headers() headers: Record<string, string>,
    @Req() req: any
  ) {
    const id = body.identifier || body.email || '';
    const forwarded = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
    const deviceMeta = {
      deviceFingerprint: String(headers['x-device-fingerprint'] || '').trim(),
      deviceAttestation: String(headers['x-device-attestation'] || '').trim(),
      deviceName: String(headers['x-device-name'] || '').trim(),
      operatingSystem: String(headers['x-device-os'] || '').trim(),
      appClient: String(headers['x-app-client'] || '').trim(),
      appVersion: String(headers['x-app-version'] || '').trim(),
      ipAddress: forwarded || req?.ip || ''
    };
    return this.authService.tenantLogin(id, body.password, body.role, deviceMeta);
  }

  @Public()
  @Post('desktop/security-heartbeat')
  @HttpCode(HttpStatus.OK)
  async desktopSecurityHeartbeat(
    @Body() body: { tenantCode?: string; deviceFingerprint?: string; deviceName?: string; operatingSystem?: string; appVersion?: string },
    @Headers() headers: Record<string, string>,
    @Req() req: any
  ) {
    return this.authService.evaluateDesktopSecurityHeartbeat(body, headers, req);
  }

  @Public()
  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() body: { email?: string; identifier?: string }) {
    const id = body.identifier || body.email || '';
    return this.authService.forgotPassword(id);
  }

  @Public()
  @Post('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body()
    body: {
      identifier?: string;
      email?: string;
      otp?: string;
      licenseKey?: string;
      newPassword?: string;
    }
  ) {
    return this.authService.resetPassword({
      identifier: body?.identifier || body?.email || '',
      otp: body?.otp,
      licenseKey: body?.licenseKey,
      newPassword: body?.newPassword || ''
    });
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

  @Public()
  @Post('tenant/register')
  @HttpCode(HttpStatus.OK)
  async registerTenant(@Body() body: any) {
    const res = await this.authService.registerTenant(body);
    return {
      ...res,
      registrationSessionId: (res as any).sessionId || null
    };
  }

  @Public()
  @Post('tenant/verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() body: { sessionId?: string; registrationSessionId?: string; otp: string }) {
    const sId = body.sessionId || body.registrationSessionId || '';
    return this.authService.verifyTenantRegistrationOtp(sId, body.otp);
  }

  @Public()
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

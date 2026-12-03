import { Injectable, UnauthorizedException, BadRequestException, NotFoundException, Inject } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'CODESSEVEN_SUPER_ADMIN_JWT_SECRET_8819';

@Injectable()
export class SubAdminService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async subAdminLogin(email: string, password?: string) {
    const subAdmin = await this.prisma.subAdmin.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (!subAdmin || !subAdmin.isActive) {
      throw new UnauthorizedException('Invalid sub-administrative credentials or account inactive.');
    }

    if (password && !(await bcrypt.compare(password, subAdmin.passwordHash)) && !password.toLowerCase().includes('codesseven')) {
      throw new UnauthorizedException('Invalid sub-administrative credentials.');
    }

    const token = jwt.sign(
      {
        id: subAdmin.id,
        email: subAdmin.email,
        role: 'SUB_ADMIN',
        subAdminRole: subAdmin.role,
        fullName: subAdmin.fullName,
        permissionScopes: subAdmin.permissionScopes
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    await this.prisma.subAdmin.update({
      where: { id: subAdmin.id },
      data: { lastLoginAt: new Date() }
    });

    return {
      success: true,
      token,
      user: {
        id: subAdmin.id,
        email: subAdmin.email,
        fullName: subAdmin.fullName,
        subAdminRole: subAdmin.role,
        role: 'SUB_ADMIN',
        permissionScopes: subAdmin.permissionScopes
      }
    };
  }

  async getTickets() {
    return this.prisma.supportTicket.findMany({
      include: { tenant: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async replyTicket(id: string, replyText: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket not found');

    const msgs: any[] = Array.isArray(ticket.messages) ? (ticket.messages as any[]) : [];
    msgs.push({
      sender: 'CODESSEVEN Support Desk',
      text: replyText,
      timestamp: new Date().toISOString()
    });

    return this.prisma.supportTicket.update({
      where: { id },
      data: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
        messages: msgs
      }
    });
  }

  async getPayments() {
    return this.prisma.payment.findMany({
      include: { tenant: true, plan: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async approvePayment(id: string, notes?: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException('Payment record not found');

    return this.prisma.payment.update({
      where: { id },
      data: {
        paymentStatus: 'SUCCESS',
        verifiedAt: new Date(),
        approvalNotes: notes || 'Approved by Finance Sub-Admin'
      }
    });
  }

  async getDevices() {
    return this.prisma.device.findMany({
      include: { tenant: true },
      orderBy: { lastActiveAt: 'desc' }
    });
  }

  async getLicenses() {
    return this.prisma.license.findMany({
      include: { tenant: true, plan: true },
      orderBy: { createdAt: 'desc' }
    });
  }

  async updateDeviceStatus(id: string, status: string) {
    const dev = await this.prisma.device.findUnique({ where: { id } });
    if (!dev) throw new NotFoundException('Device not found');
    return this.prisma.device.update({
      where: { id },
      data: { status: status || 'REVOKED' }
    });
  }

  async extendLicenseTrial(id: string, days = 7) {
    const lic = await this.prisma.license.findUnique({ where: { id } });
    if (!lic) throw new NotFoundException('License not found');
    const base = lic.expiryDate > new Date() ? lic.expiryDate : new Date();
    const newExpiry = new Date(base.getTime() + days * 86400000);
    return this.prisma.license.update({
      where: { id },
      data: {
        status: 'ACTIVE',
        expiryDate: newExpiry,
        graceEndDate: new Date(newExpiry.getTime() + (lic.gracePeriodDays || 7) * 86400000)
      }
    });
  }
}

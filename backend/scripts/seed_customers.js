const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { tenantCode: 'TNT-RETAIL-001' } });
  if (!tenant) return;

  const customers = [
    {
      name: 'Suraj Hapse',
      phone: '+91 98230 12345',
      alternatePhone: '+91 94220 98765',
      email: 'suraj.hapse@gmail.com',
      address: 'Plot 45, Savedi, Ahmednagar',
      gender: 'Male',
      customerType: 'Regular',
      creditLimit: 10000,
      allergies: 'None',
      doctorName: 'Dr. S. K. Gupta, MD',
      doctorRegNo: 'KMC-41290',
      discountPercent: 5.0
    },
    {
      name: 'Sujal Patil',
      phone: '+91 98231 23456',
      alternatePhone: null,
      email: 'sujal.patil@yahoo.com',
      address: 'Row House 12, Kothrud, Pune',
      gender: 'Male',
      customerType: 'VIP',
      creditLimit: 15000,
      allergies: 'Aspirin',
      doctorName: 'Dr. Priya Venkatraman, MBBS, DGO',
      doctorRegNo: 'MMC-2014-998',
      discountPercent: 10.0
    },
    {
      name: 'Sushant Shinde',
      phone: '+91 98232 34567',
      alternatePhone: '+91 98900 11223',
      email: 'sushant.shinde@rediffmail.com',
      address: '304, Royal Palms, Baner, Pune',
      gender: 'Male',
      customerType: 'Chronic Patient',
      creditLimit: 8000,
      allergies: 'Sulfa Drugs',
      doctorName: 'Dr. Anand Joshi, MD',
      doctorRegNo: 'MMC-88421',
      discountPercent: 5.0
    },
    {
      name: 'Sunil Jadhav',
      phone: '+91 98233 45678',
      alternatePhone: null,
      email: 'sunil.jadhav@gmail.com',
      address: 'Station Road, Rahuri Factory',
      gender: 'Male',
      customerType: 'Senior Citizen',
      creditLimit: 5000,
      allergies: 'None',
      doctorName: 'Dr. Ramesh Kale, MS',
      doctorRegNo: 'MMC-65432',
      discountPercent: 8.0
    }
  ];

  for (const c of customers) {
    const existing = await prisma.customer.findFirst({ where: { tenantId: tenant.id, phone: c.phone } });
    if (!existing) {
      await prisma.customer.create({ data: { tenantId: tenant.id, ...c } });
      console.log(`Added customer: ${c.name}`);
    }
  }
}

main().finally(() => prisma.$disconnect());

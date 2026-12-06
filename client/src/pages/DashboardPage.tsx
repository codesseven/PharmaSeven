// PHARMA SEVEN - Multi-Business SaaS ERP Executive Dashboard
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect, Suspense } from 'react';
import type { Invoice } from '../types';

const RetailPharmacyDashboard = React.lazy(() =>
  import('../components/business-dashboards/RetailPharmacyDashboard').then((m) => ({ default: m.RetailPharmacyDashboard }))
);
const DistributorDashboard = React.lazy(() =>
  import('../components/business-dashboards/DistributorDashboard').then((m) => ({ default: m.DistributorDashboard }))
);
const HospitalPharmacyDashboard = React.lazy(() =>
  import('../components/business-dashboards/HospitalPharmacyDashboard').then((m) => ({ default: m.HospitalPharmacyDashboard }))
);
const SuperStockistDashboard = React.lazy(() =>
  import('../components/business-dashboards/SuperStockistDashboard').then((m) => ({ default: m.SuperStockistDashboard }))
);
const PharmaManufacturingDashboard = React.lazy(() =>
  import('../components/business-dashboards/PharmaManufacturingDashboard').then((m) => ({ default: m.PharmaManufacturingDashboard }))
);
const SurgicalStoreDashboard = React.lazy(() =>
  import('../components/business-dashboards/SurgicalStoreDashboard').then((m) => ({ default: m.SurgicalStoreDashboard }))
);
const DoctorPortal = React.lazy(() =>
  import('../components/business-dashboards/DoctorPortal').then((m) => ({ default: m.DoctorPortal }))
);

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
  onOpenReceipt: (invoice: Invoice) => void;
  onOpenStandardInvoice: (invoice: Invoice) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onOpenReceipt,
  onOpenStandardInvoice
}) => {
  const [businessType, setBusinessType] = useState<string>(() => {
    return localStorage.getItem('tenant_business_type') || sessionStorage.getItem('tenant_business_type') || 'RETAIL_PHARMACY';
  });

  useEffect(() => {
    const handleStorageChange = () => {
      const saved = localStorage.getItem('tenant_business_type') || sessionStorage.getItem('tenant_business_type');
      if (saved && saved !== businessType) {
        setBusinessType(saved);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('tenant_business_type_changed', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('tenant_business_type_changed', handleStorageChange);
    };
  }, [businessType]);

  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-24 rounded-2xl bg-white border border-slate-200/80" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
            <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
            <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
            <div className="h-28 rounded-2xl bg-white border border-slate-200/80" />
          </div>
        </div>
      }
    >
      <div className="space-y-6">
      {/* 1. Dedicated Wholesale Distributor ERP Dashboard */}
      {businessType === 'WHOLESALE_DISTRIBUTOR' && (
        <DistributorDashboard
          onNavigate={onNavigate}
          onOpenReceipt={onOpenReceipt}
          onOpenStandardInvoice={onOpenStandardInvoice}
        />
      )}

      {/* 2. Dedicated Retail & Generic Pharmacy POS Dashboard */}
      {(businessType === 'RETAIL_PHARMACY' || businessType === 'GENERIC_PHARMACY') && (
        <RetailPharmacyDashboard
          onNavigate={onNavigate}
          onOpenReceipt={onOpenReceipt}
          onOpenStandardInvoice={onOpenStandardInvoice}
        />
      )}

      {/* 3. Hospital Pharmacy (IPD/OPD) */}
      {businessType === 'HOSPITAL_PHARMACY' && (
        <HospitalPharmacyDashboard onNavigate={onNavigate} />
      )}

      {/* 4. Super Stockist Depot */}
      {businessType === 'SUPER_STOCKIST' && (
        <SuperStockistDashboard onNavigate={onNavigate} />
      )}

      {/* 5. Pharma Manufacturing Formulation */}
      {businessType === 'MANUFACTURING' && (
        <PharmaManufacturingDashboard onNavigate={onNavigate} />
      )}

      {/* 6. Surgical & Implants Store */}
      {businessType === 'SURGICAL_STORE' && (
        <SurgicalStoreDashboard onNavigate={onNavigate} />
      )}

      {/* 7. Doctor Clinical Portal & Digital Rx */}
      {businessType === 'DOCTOR' && (
        <DoctorPortal onNavigate={onNavigate} />
      )}
      </div>
    </Suspense>
  );
};

// PHARMA SEVEN - Multi-Business SaaS ERP Executive Dashboard
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import type { Invoice } from '../types';
import { RetailPharmacyDashboard } from '../components/business-dashboards/RetailPharmacyDashboard';
import { DistributorDashboard } from '../components/business-dashboards/DistributorDashboard';
import { HospitalPharmacyDashboard } from '../components/business-dashboards/HospitalPharmacyDashboard';
import { SuperStockistDashboard } from '../components/business-dashboards/SuperStockistDashboard';
import { PharmaManufacturingDashboard } from '../components/business-dashboards/PharmaManufacturingDashboard';
import { SurgicalStoreDashboard } from '../components/business-dashboards/SurgicalStoreDashboard';
import { DoctorPortal } from '../components/business-dashboards/DoctorPortal';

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
    <div className="space-y-6">
      {/* 1. Dedicated Wholesale Distributor ERP Dashboard */}
      {businessType === 'WHOLESALE_DISTRIBUTOR' && (
        <DistributorDashboard onNavigate={onNavigate} />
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
  );
};

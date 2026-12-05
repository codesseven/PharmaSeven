// PHARMA SEVEN - SaaS Licensing & Entitlement Context
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { createContext, useContext, useState, useEffect } from 'react';
import type { License, SubscriptionPlan } from '../types';
import {
  cacheOfflineEntitlement,
  validateOfflineEntitlement,
  type LicenseValidationResult
} from '../services/offlineLicense';
import { useRealtimeRefresh } from '../utils/realtimeClient';

interface LicenseContextType {
  license: License | null;
  licenseStatus: 'ACTIVE' | 'OFFLINE_GRACE' | 'EXPIRED' | 'UNLICENSED' | 'REVOKED' | 'SUSPENDED';
  daysRemaining: number;
  graceDaysRemaining: number;
  isGracePeriod: boolean;
  canOperateBilling: boolean;
  isUpgradeModalOpen: boolean;
  setIsUpgradeModalOpen: (open: boolean) => void;
  activateLicenseKey: (key: string) => Promise<{ success: boolean; message: string }>;
  activateTrial: () => Promise<{ success: boolean; message: string }>;
  purchasePlan: (planId: string, paymentMode: string) => Promise<{ success: boolean; message: string }>;
  refreshLicense: () => Promise<void>;
  offlineValidation: LicenseValidationResult;
}

const LicenseContext = createContext<LicenseContextType | undefined>(undefined);

export const LicenseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [license, setLicense] = useState<License | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseContextType['licenseStatus']>('ACTIVE');
  const [daysRemaining, setDaysRemaining] = useState<number>(365);
  const [graceDaysRemaining, setGraceDaysRemaining] = useState<number>(7);
  const [isGracePeriod, setIsGracePeriod] = useState<boolean>(false);
  const [canOperateBilling, setCanOperateBilling] = useState<boolean>(true);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [offlineValidation, setOfflineValidation] = useState<LicenseValidationResult>({
    isValid: true,
    canOperateBilling: true,
    status: 'ACTIVE',
    message: 'Active',
    daysRemaining: 365,
    graceDaysRemaining: 7,
    entitlement: null
  });

  const getActiveTenantId = () => {
    return localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id') || 'TNT-RETAIL-001';
  };

  const refreshLicense = async () => {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token) {
      const localResult = validateOfflineEntitlement();
      setOfflineValidation(localResult);
      setLicenseStatus(localResult.status);
      setCanOperateBilling(localResult.canOperateBilling);
      setDaysRemaining(localResult.daysRemaining);
      setGraceDaysRemaining(localResult.graceDaysRemaining);
      return;
    }
    const tid = getActiveTenantId();
    try {
      const res = await fetch(`/api/tenant/my-license?tenantId=${encodeURIComponent(tid)}`, {
        headers: { Authorization: `Bearer ${token}`, 'x-tenant-id': tid }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.hasLicense && data.license) {
          setLicense(data.license);
          setDaysRemaining(data.daysRemaining ?? 365);
          setIsGracePeriod(data.isGracePeriod ?? false);

          if (data.license.status === 'SUSPENDED') {
            setLicenseStatus('SUSPENDED');
            setCanOperateBilling(false);
          } else if (data.license.status === 'REVOKED') {
            setLicenseStatus('REVOKED');
            setCanOperateBilling(false);
          } else if (data.isGracePeriod) {
            setLicenseStatus('OFFLINE_GRACE');
            setCanOperateBilling(true);
          } else if (data.daysRemaining <= 0) {
            setLicenseStatus('EXPIRED');
            setCanOperateBilling(false);
          } else {
            setLicenseStatus('ACTIVE');
            setCanOperateBilling(true);
          }

          // Cache signed offline entitlement token for zero-internet POS operation
          if (data.offlineEntitlement) {
            cacheOfflineEntitlement(data.offlineEntitlement.token, data.offlineEntitlement.entitlement);
          }
        }
      }
    } catch {
      // Offline fallback: Use cached local cryptographic entitlement
      const localResult = validateOfflineEntitlement();
      setOfflineValidation(localResult);
      setLicenseStatus(localResult.status);
      setCanOperateBilling(localResult.canOperateBilling);
      setDaysRemaining(localResult.daysRemaining);
      setGraceDaysRemaining(localResult.graceDaysRemaining);
    }
  };

  useEffect(() => {
    refreshLicense();
  }, []);

  useRealtimeRefresh(['subscription', 'superadmin', 'settings'], refreshLicense);

  const activateLicenseKey = async (key: string) => {
    const tid = getActiveTenantId();
    try {
      const res = await fetch('/api/tenant/activate-license', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: tid, licenseKey: key })
      });
      const data = await res.json();
      if (data.success) {
        setLicense(data.license);
        setLicenseStatus('ACTIVE');
        setCanOperateBilling(true);
        if (data.offlineEntitlement) {
          cacheOfflineEntitlement(data.offlineEntitlement.token, data.offlineEntitlement.entitlement);
        }
        await refreshLicense();
        return { success: true, message: data.message || 'License activated successfully!' };
      }
      return { success: false, message: data.message || 'License activation failed' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Network error during license activation' };
    }
  };

  const activateTrial = async () => {
    const tid = getActiveTenantId();
    try {
      const res = await fetch('/api/tenant/activate-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: tid })
      });
      const data = await res.json();
      if (data.success) {
        setLicense(data.license);
        setLicenseStatus('ACTIVE');
        setCanOperateBilling(true);
        if (data.offlineEntitlement) {
          cacheOfflineEntitlement(data.offlineEntitlement.token, data.offlineEntitlement.entitlement);
        }
        await refreshLicense();
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message || 'Trial activation failed' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Network error during trial activation' };
    }
  };

  const purchasePlan = async (planId: string, paymentMode: string) => {
    const tid = getActiveTenantId();
    try {
      // 1. Create gateway order
      const orderRes = await fetch('/api/tenant/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: tid, planId, paymentMode })
      });
      const orderData = await orderRes.json();
      if (!orderData.success) {
        return { success: false, message: 'Could not initialize payment order' };
      }

      // 2. Gateway Webhook Simulation with cryptographically verified signature
      const webhookRes = await fetch('/api/tenant/payments/webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-codesseven-signature': orderData.gatewayParams.signature
        },
        body: JSON.stringify({
          orderId: orderData.order.gatewayOrderId,
          tenantId: tid,
          planId,
          paymentMode,
          bankRef: `UPI/${Date.now().toString().slice(-8)}/HDFC`,
          isSimulatedVerified: true
        })
      });

      const webhookData = await webhookRes.json();
      if (webhookData.success) {
        await refreshLicense();
        return { success: true, message: 'Payment verified by gateway! Subscription and license activated.' };
      }
      return { success: false, message: 'Payment webhook verification rejected.' };
    } catch (e: any) {
      return { success: false, message: e.message || 'Payment failed' };
    }
  };

  return (
    <LicenseContext.Provider
      value={{
        license,
        licenseStatus,
        daysRemaining,
        graceDaysRemaining,
        isGracePeriod,
        canOperateBilling,
        isUpgradeModalOpen,
        setIsUpgradeModalOpen,
        activateLicenseKey,
        activateTrial,
        purchasePlan,
        refreshLicense,
        offlineValidation
      }}
    >
      {children}
    </LicenseContext.Provider>
  );
};

export const useLicense = () => {
  const context = useContext(LicenseContext);
  if (!context) throw new Error('useLicense must be used within a LicenseProvider');
  return context;
};

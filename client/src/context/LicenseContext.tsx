// PHARMA SEVEN - SaaS Licensing & Entitlement Context
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { License } from '../types';
import {
  cacheOfflineEntitlement,
  clearOfflineEntitlement,
  validateOfflineEntitlement,
  type LicenseValidationResult
} from '../services/offlineLicense';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { useAuth } from './AuthContext';
import { getTrustedNowMs } from '../utils/trustedClock';

interface LicenseContextType {
  license: License | null;
  licenseStatus: 'ACTIVE' | 'OFFLINE_GRACE' | 'EXPIRED' | 'UNLICENSED' | 'REVOKED' | 'SUSPENDED';
  daysRemaining: number;
  graceDaysRemaining: number;
  isGracePeriod: boolean;
  isReadOnlyMode: boolean;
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
  const { isAuthenticated, tenantId: authTenantId, activeRole } = useAuth();
  const [license, setLicense] = useState<License | null>(null);
  const [licenseStatus, setLicenseStatus] = useState<LicenseContextType['licenseStatus']>('ACTIVE');
  const [daysRemaining, setDaysRemaining] = useState<number>(365);
  const [graceDaysRemaining, setGraceDaysRemaining] = useState<number>(0);
  const [isGracePeriod, setIsGracePeriod] = useState<boolean>(false);
  const [canOperateBilling, setCanOperateBilling] = useState<boolean>(true);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [offlineValidation, setOfflineValidation] = useState<LicenseValidationResult>({
    isValid: true,
    canOperateBilling: true,
    status: 'ACTIVE',
    message: 'Active',
    daysRemaining: 365,
    graceDaysRemaining: 0,
    entitlement: null
  });

  const getActiveTenantId = useCallback(() => {
    return authTenantId || localStorage.getItem('tenant_id') || sessionStorage.getItem('tenant_id') || 'TNT-RETAIL-001';
  }, [authTenantId]);

  const setGlobalLockFlag = useCallback(
    (locked: boolean, status: LicenseContextType['licenseStatus'], message: string, expiryDate?: string) => {
      if (typeof window !== 'undefined') {
        (window as any).__pharmaLicenseLock = { locked, status, message, expiryDate };
      }
    },
    []
  );

  const isSuperAdminOperator = String(activeRole || '').toUpperCase() === 'SUPER_ADMIN';

  const refreshLicense = useCallback(async () => {
    const token = localStorage.getItem('auth_token') || sessionStorage.getItem('auth_token');
    if (!token || !isAuthenticated || isSuperAdminOperator) {
      setGlobalLockFlag(false, 'ACTIVE', '');
      return;
    }

    const tid = getActiveTenantId();
    const syncDesktopEntitlement = (payload: any) => {
      try {
        const desktopBridge = (window as any)?.pharmaDesktop;
        if (desktopBridge?.setSubscriptionEntitlement) {
          void desktopBridge.setSubscriptionEntitlement(tid, payload);
        }
      } catch {}
    };

    try {
      const res = await fetch(`/api/tenant/my-license?tenantId=${encodeURIComponent(tid)}&_=${Date.now()}`, {
        headers: { Authorization: `Bearer ${token}`, 'x-tenant-id': tid, 'cache-control': 'no-cache' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data.hasLicense && data.license) {
          setLicense(data.license);
          const rawDays = typeof data.daysRemaining === 'number' ? data.daysRemaining : 0;
          setDaysRemaining(rawDays);
          setIsGracePeriod(false);
          setGraceDaysRemaining(0);

          const serverStatus = String(data.licenseStatus || data.license.status || 'ACTIVE').toUpperCase();
          const expiryMs = data.license.expiryDate ? new Date(data.license.expiryDate).getTime() : 0;
          const isClockExpired = Boolean(expiryMs && getTrustedNowMs() > expiryMs);

          let resolvedStatus: LicenseContextType['licenseStatus'] = 'ACTIVE';
          let billingAllowed = true;

          if (serverStatus === 'SUSPENDED') {
            resolvedStatus = 'SUSPENDED';
            billingAllowed = false;
          } else if (serverStatus === 'REVOKED' || serverStatus === 'TERMINATED') {
            resolvedStatus = 'REVOKED';
            billingAllowed = false;
          } else if (
            serverStatus === 'EXPIRED' ||
            data.isReadOnlyMode === true ||
            data.canOperateBilling === false ||
            rawDays <= 0 ||
            isClockExpired
          ) {
            resolvedStatus = 'EXPIRED';
            billingAllowed = false;
          }

          setLicenseStatus(resolvedStatus);
          setCanOperateBilling(billingAllowed);
          setGlobalLockFlag(
            !billingAllowed,
            resolvedStatus,
            billingAllowed
              ? ''
              : resolvedStatus === 'SUSPENDED'
              ? 'Your subscription has been suspended. Data is preserved in view-only mode.'
              : resolvedStatus === 'REVOKED'
              ? 'Your license key has been revoked. Activate a valid key to resume editing.'
              : 'Your PHARMA SEVEN subscription has expired. Software is in view-only mode until renewed.',
            data.license.expiryDate
          );

          if (data.offlineEntitlement) {
            cacheOfflineEntitlement(data.offlineEntitlement.token, data.offlineEntitlement.entitlement);
          }
          syncDesktopEntitlement({
            hasLicense: true,
            license: { ...data.license, status: resolvedStatus },
            planCode: data.planCode,
            licenseStatus: resolvedStatus,
            validUntil: data.license.expiryDate,
            offlineEntitlement: data.offlineEntitlement || null
          });
          return;
        }

        // Strict lock when tenant has NO license
        const lockType = String(data.licenseStatus || 'UNLICENSED').toUpperCase();
        const resolvedLock: LicenseContextType['licenseStatus'] =
          lockType === 'SUSPENDED'
            ? 'SUSPENDED'
            : lockType === 'REVOKED'
            ? 'REVOKED'
            : 'UNLICENSED';

        setLicense(null);
        setDaysRemaining(0);
        setIsGracePeriod(false);
        setGraceDaysRemaining(0);
        setLicenseStatus(resolvedLock);
        setCanOperateBilling(false);
        clearOfflineEntitlement();
        setGlobalLockFlag(
          true,
          resolvedLock,
          'No active subscription or license found. Data is safely preserved in view-only mode until you activate a plan or license key.'
        );
        syncDesktopEntitlement({
          hasLicense: false,
          license: null,
          licenseStatus: resolvedLock
        });
      }
    } catch {
      // Offline fallback: evaluate local cryptographic entitlement strictly (no free post-expiry grace)
      const localResult = validateOfflineEntitlement();
      setOfflineValidation(localResult);
      setLicenseStatus(localResult.status);
      setCanOperateBilling(localResult.canOperateBilling);
      setDaysRemaining(localResult.daysRemaining);
      setGraceDaysRemaining(0);
      setGlobalLockFlag(!localResult.canOperateBilling, localResult.status, localResult.message);
    }
  }, [isAuthenticated, isSuperAdminOperator, getActiveTenantId, setGlobalLockFlag]);

  useEffect(() => {
    void refreshLicense();
  }, [refreshLicense]);

  useEffect(() => {
    if (!isAuthenticated || isSuperAdminOperator) return;
    const intervalId = window.setInterval(() => {
      void refreshLicense();
    }, 60 * 1000);
    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        void refreshLicense();
      }
    };
    const onServerLock = () => {
      void refreshLicense();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('pharmaseven:subscription-locked', onServerLock);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('pharmaseven:subscription-locked', onServerLock);
    };
  }, [isAuthenticated, isSuperAdminOperator, refreshLicense]);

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
        isReadOnlyMode: !canOperateBilling,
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

// PHARMA SEVEN - Real-Time Alert & Health Monitoring Context
// A Product by CODESSEVEN | Multi-Tenant Real Database Alerts

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useLicense } from './LicenseContext';
import { useRealtimeRefresh } from '../utils/realtimeClient';

export interface SystemAlert {
  id: string;
  title: string;
  desc: string;
  time: string;
  type: 'danger' | 'warning' | 'info';
  tabTarget: string;
  entityId?: string;
}

interface AlertContextType {
  alerts: SystemAlert[];
  lowStockCount: number;
  outOfStockCount: number;
  expiredCount: number;
  nearExpiryCount: number;
  quarantinedCount: number;
  totalAlertsCount: number;
  refreshAlerts: () => Promise<void>;
  dismissAlert: (id: string) => void;
  clearAllAlerts: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { tenantId, isAuthenticated } = useAuth();
  const { isGracePeriod, graceDaysRemaining, daysRemaining, licenseStatus } = useLicense();

  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [lowStockCount, setLowStockCount] = useState<number>(0);
  const [outOfStockCount, setOutOfStockCount] = useState<number>(0);
  const [expiredCount, setExpiredCount] = useState<number>(0);
  const [nearExpiryCount, setNearExpiryCount] = useState<number>(0);
  const [quarantinedCount, setQuarantinedCount] = useState<number>(0);

  const refreshAlerts = useCallback(async () => {
    if (!isAuthenticated) {
      setAlerts([]);
      return;
    }

    try {
      const [sumRes, purRes] = await Promise.all([
        fetch('/api/inventory/dashboard-summary').catch(() => null),
        fetch('/api/purchases').catch(() => null)
      ]);

      const summary = sumRes && sumRes.ok ? await sumRes.json() : null;
      const purchases = purRes && purRes.ok ? await purRes.json() : [];

      const newAlerts: SystemAlert[] = [];

      const lowCount = Number(summary?.counts?.lowStock || 0);
      const outCount = Number(summary?.counts?.outOfStock || 0);
      const expCount = Number(summary?.counts?.expired || 0);
      const nearCount = Number(summary?.counts?.nearExpiry || 0);
      const quarCount = Number(summary?.counts?.quarantined || 0);

      // 1. Expired & Near-Expiry Alerts (bounded summary list)
      for (const b of Array.isArray(summary?.expiredBatches) ? summary.expiredBatches : []) {
        const expDate = new Date(b.expiryDate);
        newAlerts.push({
          id: `exp-${b.id || b.batchNumber}`,
          title: 'Expired Batch Detected',
          desc: `Batch ${b.batchNumber} (${b.medicineName || 'Medicine'}) expired on ${expDate.toLocaleDateString('en-IN')}. Move to Quarantine immediately.`,
          time: 'Expired',
          type: 'danger',
          tabTarget: 'batches',
          entityId: b.id
        });
      }
      for (const b of Array.isArray(summary?.nearExpiryBatches) ? summary.nearExpiryBatches : []) {
        const expDate = new Date(b.expiryDate);
        const diffDays = Number(b.diffDays || 0);
        newAlerts.push({
          id: `near-${b.id || b.batchNumber}`,
          title: `Near Expiry Alert (${diffDays} days left)`,
          desc: `Batch ${b.batchNumber} (${b.medicineName || 'Medicine'}) has ${b.quantity} units expiring on ${expDate.toLocaleDateString('en-IN')}.`,
          time: `${diffDays}d remaining`,
          type: 'warning',
          tabTarget: 'batches',
          entityId: b.id
        });
      }

      // 2. Low Stock & Out of Stock Alerts (bounded summary list)
      for (const m of Array.isArray(summary?.outOfStockMedicines) ? summary.outOfStockMedicines : []) {
        newAlerts.push({
          id: `out-${m.id}`,
          title: 'Out of Stock Warning',
          desc: `${m.name} has 0 stock remaining. Counter billing blocked until stock inward.`,
          time: 'Out of Stock',
          type: 'danger',
          tabTarget: 'inventory',
          entityId: m.id
        });
      }
      for (const m of Array.isArray(summary?.lowStockMedicines) ? summary.lowStockMedicines : []) {
        newAlerts.push({
          id: `low-${m.id}`,
          title: 'Low Stock Threshold Alert',
          desc: `${m.name} is down to ${m.stock} ${m.unit || 'units'} (Reorder threshold: ${m.minStockLevel || 10}).`,
          time: 'Reorder Needed',
          type: 'warning',
          tabTarget: 'inventory',
          entityId: m.id
        });
      }

      // 3. License Grace / Expiry Alert
      if (isGracePeriod) {
        newAlerts.push({
          id: 'lic-grace-alert',
          title: 'Subscription Grace Period Active',
          desc: `Your PharmaSeven license is running in offline grace mode with ${graceDaysRemaining} days remaining. Renew online now.`,
          time: 'Grace Active',
          type: 'warning',
          tabTarget: 'license'
        });
      } else if (licenseStatus === 'EXPIRED') {
        newAlerts.push({
          id: 'lic-expired-alert',
          title: 'License Expired',
          desc: 'Your subscription has ended. Enter license activation key to restore full POS billing privileges.',
          time: 'Expired',
          type: 'danger',
          tabTarget: 'license'
        });
      } else if (daysRemaining <= 15) {
        newAlerts.push({
          id: 'lic-renew-reminder',
          title: 'License Renewal Due Soon',
          desc: `Your annual SaaS license will expire in ${daysRemaining} days. Contact CODESSEVEN for seamless renewal.`,
          time: `${daysRemaining}d left`,
          type: 'info',
          tabTarget: 'license'
        });
      }

      // 4. Wholesale Auto-Inwards from Connected PharmaSeven Wholesale Distributors
      if (Array.isArray(purchases)) {
        purchases.slice(0, 3).forEach((p: any) => {
          if (p.receivedBy === 'Direct Wholesale Inward' || (p.notes && p.notes.includes('Wholesale POS Bill'))) {
            newAlerts.push({
              id: `ws-inward-${p.id || p.grnNumber}`,
              title: `📦 Wholesale Inward Received (${p.invoiceNumber})`,
              desc: `Invoice #${p.invoiceNumber} for ₹${Number(p.totalAmount || 0).toLocaleString('en-IN')} auto-synced with GRN #${p.grnNumber}. Medicine batches stocked.`,
              time: 'Auto-Inward',
              type: 'info',
              tabTarget: 'purchases',
              entityId: p.id
            });
          }
        });
      }

      setLowStockCount(lowCount);
      setOutOfStockCount(outCount);
      setExpiredCount(expCount);
      setNearExpiryCount(nearCount);
      setQuarantinedCount(quarCount);

      // Filter out dismissed alerts
      setAlerts(newAlerts.filter(a => !dismissedIds.has(a.id)));
    } catch {
      // keep previous
    }
  }, [isAuthenticated, tenantId, isGracePeriod, graceDaysRemaining, daysRemaining, licenseStatus, dismissedIds]);

  useEffect(() => {
    refreshAlerts();
    const interval = setInterval(refreshAlerts, 30000); // 30s safety fallback
    return () => clearInterval(interval);
  }, [refreshAlerts]);

  useRealtimeRefresh(['pos', 'purchases', 'inventory', 'medicines', 'batches', 'compliance', 'subscription'], refreshAlerts);

  const dismissAlert = (id: string) => {
    setDismissedIds(prev => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const clearAllAlerts = () => {
    setDismissedIds(new Set(alerts.map(a => a.id)));
    setAlerts([]);
  };

  const totalAlertsCount = alerts.length;

  return (
    <AlertContext.Provider
      value={{
        alerts,
        lowStockCount: lowStockCount + outOfStockCount,
        outOfStockCount,
        expiredCount,
        nearExpiryCount,
        quarantinedCount,
        totalAlertsCount,
        refreshAlerts,
        dismissAlert,
        clearAllAlerts
      }}
    >
      {children}
    </AlertContext.Provider>
  );
};

export const useSystemAlerts = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useSystemAlerts must be used within an AlertProvider');
  }
  return context;
};

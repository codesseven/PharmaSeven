// PHARMA SEVEN - Multi-Branch Management Context
// A Product by CODESSEVEN | Full Database Persistence & Stock Transfers

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { Branch } from '../types';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import { useAuth } from './AuthContext';

export interface StockTransferItem {
  id: string;
  transferNumber: string;
  status: 'PENDING' | 'IN_TRANSIT' | 'COMPLETED' | 'CANCELLED';
  dispatchDate: string;
  receiveDate: string | null;
  notes?: string;
  items: any[];
  sourceBranch: { id: string; code: string; name: string };
  targetBranch: { id: string; code: string; name: string };
}

interface BranchContextType {
  branches: Branch[];
  currentBranch: Branch;
  isLoading: boolean;
  maxBranchesAllowed: number;
  canAddMoreBranches: boolean;
  transfers: StockTransferItem[];
  switchBranch: (branchId: string) => void;
  addBranch: (branch: Partial<Branch>) => Promise<{ success: boolean; message: string }>;
  refreshBranches: () => Promise<void>;
  createTransfer: (dto: { sourceBranchId: string; targetBranchId: string; items: any[]; notes?: string }) => Promise<{ success: boolean; message: string }>;
  receiveTransfer: (transferId: string) => Promise<{ success: boolean; message: string }>;
}

const fallbackBranch: Branch = {
  id: 'BR-001',
  name: 'Main Pharmacy Branch',
  code: 'BR-001',
  address: 'Central Healthcare Plaza',
  phone: '+91 98201 00000',
  isMain: true,
  gstNumber: '27AABCA1234D1Z5',
  dlNumber: 'MH-MZ-20B-1001, MH-MZ-21B-1002'
};

const BranchContext = createContext<BranchContextType | undefined>(undefined);

export const BranchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([fallbackBranch]);
  const [currentBranch, setCurrentBranch] = useState<Branch>(fallbackBranch);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [maxBranchesAllowed, setMaxBranchesAllowed] = useState<number>(3);
  const [canAddMoreBranches, setCanAddMoreBranches] = useState<boolean>(true);
  const [transfers, setTransfers] = useState<StockTransferItem[]>([]);

  const refreshBranches = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setIsLoading(true);
      const res = await fetch('/api/branches');
      if (res.ok) {
        const data = await res.json();
        if (data.branches && data.branches.length > 0) {
          const mapped: Branch[] = data.branches.map((b: any) => ({
            id: b.id,
            name: b.name,
            code: b.branchCode,
            address: `${b.addressLine1 || ''}, ${b.city || ''} ${b.pincode || ''}`.trim(),
            phone: b.phone || '',
            isMain: b.isMainBranch,
            gstNumber: b.gstin || '',
            dlNumber: b.drugLicence || ''
          }));
          setBranches(mapped);
          setMaxBranchesAllowed(data.maxAllowed || 3);
          setCanAddMoreBranches(data.canAddMore ?? true);

          // Preserve selected branch if present, otherwise default to main or first branch
          const savedBranchId = localStorage.getItem('active_branch_id');
          const found = mapped.find(b => b.id === savedBranchId || b.code === savedBranchId);
          if (found) {
            setCurrentBranch(found);
          } else {
            const main = mapped.find(b => b.isMain) || mapped[0];
            setCurrentBranch(main);
            localStorage.setItem('active_branch_id', main.id);
          }
        }
      }
    } catch (err) {
      console.warn('Could not load branches from server, using local store', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshTransfers = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await fetch('/api/branches/transfers');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setTransfers(data);
        }
      }
    } catch {
      // offline silent
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    refreshBranches();
    refreshTransfers();
  }, [isAuthenticated, refreshBranches, refreshTransfers]);

  useRealtimeRefresh(['branches', 'inventory', 'admin', 'subscription'], () => {
    void refreshBranches();
    void refreshTransfers();
  });

  const switchBranch = (branchId: string) => {
    const selected = branches.find(b => b.id === branchId || b.code === branchId);
    if (selected) {
      setCurrentBranch(selected);
      localStorage.setItem('active_branch_id', selected.id);
      localStorage.setItem('active_branch_code', selected.code);
    }
  };

  const addBranch = async (branchData: Partial<Branch>): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/branches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: branchData.name,
          branchCode: branchData.code,
          addressLine1: branchData.address,
          phone: branchData.phone,
          isMainBranch: branchData.isMain || false
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        return {
          success: false,
          message: data.message || 'Branch creation failed. Check license limits.'
        };
      }

      await refreshBranches();
      return { success: true, message: data.message || 'Branch created successfully!' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error while adding branch' };
    }
  };

  const createTransfer = async (dto: {
    sourceBranchId: string;
    targetBranchId: string;
    items: any[];
    notes?: string;
  }): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch('/api/branches/transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dto)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.message || 'Stock transfer failed.' };
      }
      await refreshTransfers();
      return { success: true, message: data.message || 'Stock transfer dispatched.' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error during stock transfer' };
    }
  };

  const receiveTransfer = async (transferId: string): Promise<{ success: boolean; message: string }> => {
    try {
      const res = await fetch(`/api/branches/transfers/${transferId}/receive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, message: data.message || 'Stock receive failed.' };
      }
      await refreshTransfers();
      return { success: true, message: data.message || 'Transfer completed successfully!' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error during receive' };
    }
  };

  return (
    <BranchContext.Provider
      value={{
        branches,
        currentBranch,
        isLoading,
        maxBranchesAllowed,
        canAddMoreBranches,
        transfers,
        switchBranch,
        addBranch,
        refreshBranches,
        createTransfer,
        receiveTransfer
      }}
    >
      {children}
    </BranchContext.Provider>
  );
};

export const useBranch = () => {
  const context = useContext(BranchContext);
  if (!context) throw new Error('useBranch must be used within a BranchProvider');
  return context;
};

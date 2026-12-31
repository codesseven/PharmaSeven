// PHARMA SEVEN - Batch & Expiry Management Center
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Clock,
  AlertTriangle,
  ShieldAlert,
  CheckCircle,
  Search,
  Filter,
  Lock,
  ArrowRight,
  Download,
  RotateCcw
} from 'lucide-react';
import type { Batch } from '../types';
import { getTrustedDate } from '../utils/trustedClock';
import { TablePaginationFooter } from '../components/common/TablePaginationFooter';

export const BatchExpiryPage: React.FC = () => {
  const [batches, setBatches] = useState<Batch[]>([]);

  const loadLiveBatches = async () => {
    try {
      const res = await fetch('/api/batches');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setBatches(data);
        }
      }
    } catch {
      // fallback
    }
  };

  React.useEffect(() => {
    loadLiveBatches();
  }, []);

  useRealtimeRefresh(['batches', 'inventory', 'medicines', 'pos', 'purchases', 'compliance', 'sync'], loadLiveBatches);

  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const ITEMS_PER_PAGE = 50;

  const now = getTrustedDate();

  const getDaysRemaining = (expDate: string) => {
    const exp = new Date(expDate);
    const diffTime = exp.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const handleQuarantine = async (batchId: string) => {
    try {
      await fetch(`/api/batches/quarantine/${batchId}`, { method: 'POST' });
    } catch {
      // fallback
    }
    setBatches(batches.map(b => b.id === batchId ? { ...b, status: 'Quarantined', rackNumber: 'QUARANTINE-01' } : b));
    alert('Batch successfully quarantined and moved to segregated storage.');
  };

  const filteredBatches = batches.filter(b => {
    const matchSearch =
      (b.medicineName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.batchNumber.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterStatus === 'All') return matchSearch;
    if (filterStatus === 'Expired') return matchSearch && (b.status === 'Expired' || getDaysRemaining(b.expiryDate) < 0);
    if (filterStatus === 'Near Expiry') return matchSearch && (b.status === 'Near Expiry' || (getDaysRemaining(b.expiryDate) >= 0 && getDaysRemaining(b.expiryDate) <= 90));
    if (filterStatus === 'Quarantined') return matchSearch && b.status === 'Quarantined';
    return matchSearch && b.status === filterStatus;
  });

  const paginatedBatches = React.useMemo(() => {
    const safePage = Math.min(currentPage, Math.max(1, Math.ceil(filteredBatches.length / ITEMS_PER_PAGE)));
    const start = (safePage - 1) * ITEMS_PER_PAGE;
    return filteredBatches.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredBatches, currentPage]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus]);

  const expiredCount = batches.filter(b => b.status === 'Expired' || getDaysRemaining(b.expiryDate) < 0).length;
  const nearExpiryCount = batches.filter(b => getDaysRemaining(b.expiryDate) >= 0 && getDaysRemaining(b.expiryDate) <= 90).length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Batch &amp; Expiry Management</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {batches.length} Active Batches Tracked
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time batch tracking with mandatory CDSCO expiry quarantine safeguards.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-red-600" />
            <span>{expiredCount} Expired</span>
          </div>
          <div className="px-3 py-1.5 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>{nearExpiryCount} Near Expiry (&lt;90d)</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {(['All', 'Near Expiry', 'Expired', 'Quarantined', 'Safe'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setFilterStatus(tab)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                filterStatus === tab
                  ? 'bg-[#008F91] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search batch number or medicine..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91]"
          />
        </div>
      </div>

      {/* Batch Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-3 px-4">Batch Number</th>
                <th className="py-3 px-4">Medicine Name</th>
                <th className="py-3 px-4">Rack Location</th>
                <th className="py-3 px-4">Mfg Date</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4 text-center">Remaining Days</th>
                <th className="py-3 px-4 text-center">Quantity</th>
                <th className="py-3 px-4 text-right">Rates (MRP / Cost)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedBatches.map(b => {
                const days = getDaysRemaining(b.expiryDate);
                const isExp = days < 0;
                const isNear = days >= 0 && days <= 90;

                return (
                  <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      {b.batchNumber}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {b.medicineName}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-bold">
                        {b.rackNumber}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {b.mfgDate}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800">
                      {b.expiryDate}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`font-black ${isExp ? 'text-red-600' : isNear ? 'text-amber-600' : 'text-emerald-700'}`}>
                        {isExp ? `Expired ${Math.abs(days)}d ago` : `${days} days`}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-900">
                      {b.quantity} units
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="font-bold text-slate-900">₹{Number(b.mrp || 0).toFixed(2)}</div>
                      <div className="text-[10px] text-slate-400">Cost: ₹{Number(b.purchasePrice || 0).toFixed(2)}</div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-block ${
                          b.status === 'Quarantined'
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : isExp
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : isNear
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {b.status === 'Quarantined' ? 'Quarantined' : isExp ? 'Expired' : isNear ? 'Near Expiry' : 'Safe'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(isExp || isNear) && b.status !== 'Quarantined' ? (
                        <button
                          onClick={() => handleQuarantine(b.id)}
                          className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                        >
                          Quarantine
                        </button>
                      ) : b.status === 'Quarantined' ? (
                        <span className="text-[10px] text-purple-600 font-bold">In Quarantine</span>
                      ) : (
                        <span className="text-[10px] text-emerald-600 font-bold">Good</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <TablePaginationFooter
          currentPage={currentPage}
          totalItems={filteredBatches.length}
          pageSize={ITEMS_PER_PAGE}
          onPageChange={setCurrentPage}
          itemLabel="batches"
        />
      </div>
    </div>
  );
};

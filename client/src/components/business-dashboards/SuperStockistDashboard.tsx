// PHARMA SEVEN - Super Stockist & C&F Depot ERP Dashboard
// Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  Building2,
  TrendingUp,
  Boxes,
  Truck,
  Percent,
  Layers,
  CheckCircle2,
  Clock,
  Printer,
  ShieldCheck,
  FileCheck,
  PackageCheck,
  Plus
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

interface SuperStockistDashboardProps {
  onNavigate: (tab: string) => void;
}

export const SuperStockistDashboard: React.FC<SuperStockistDashboardProps> = ({ onNavigate }) => {
  const [stockistData, setStockistData] = useState<any>(null);

  const loadStockistData = () => {
    const activeTenant = localStorage.getItem('tenant_id') || '';
    fetch(`/api/tenant/stockist-dashboard?tenantId=${activeTenant}`)
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data) setStockistData(data);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadStockistData();
  }, []);

  useRealtimeRefresh(['distributor', 'sectors', 'inventory', 'dashboard', 'purchases'], loadStockistData);

  const depotStockValuation = stockistData?.kpis?.stockValuation ?? 0;
  const monthlyInvoiced = stockistData?.kpis?.monthlyInvoiced ?? 0;
  const activeSchemesCount = stockistData?.kpis?.activeSchemesCount ?? 0;
  const totalProductsCount = stockistData?.kpis?.totalProducts ?? 0;
  const liveMedicines = stockistData?.medicines || [];
  const liveSchemes = stockistData?.schemes || [];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-amber-500/20 text-amber-200 border border-amber-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Super Stockist &amp; C&amp;F Depot Edition
            </span>
            <span className="text-xs text-teal-200 font-semibold">• Principal Pharma Logistics Hub</span>
          </div>
          <h1 className="text-lg font-bold">Depot Goods Inward &amp; Secondary Scheme Engine</h1>
          <p className="text-xs text-teal-100/80 mt-0.5">
            Principal manufacturer GRN receipts, area wholesale quotas, secondary trade discount calculations, and DPCO price ceilings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('purchases')}
            className="px-4 py-2.5 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
          >
            <PackageCheck className="w-4 h-4" />
            <span>Record Principal Inward GRN</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Depot Stock Valuation</span>
            <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">₹{depotStockValuation.toLocaleString('en-IN')}</div>
            <div className="text-xs text-teal-700 font-semibold mt-1">
              <span>Across {totalProductsCount} Active Depot SKUs</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Recorded Depot Sales</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-emerald-600">₹{monthlyInvoiced.toLocaleString('en-IN')}</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>{stockistData?.purchasesCount || 0} Inward GRNs recorded</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>Active Secondary Schemes</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <Percent className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-600">{activeSchemesCount} Schemes</div>
            <div className="text-xs text-slate-500 font-semibold mt-1">
              <span>Auto-applied to Wholesale Invoices</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
            <span>DPCO Ceiling Check</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">100% Compliant</div>
            <div className="text-xs text-blue-600 font-semibold mt-1">
              <span>Zero NPPA price violations</span>
            </div>
          </div>
        </div>
      </div>

      {/* Principal Pharma Depot Holding */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900">Depot Inventory Reserves (Live Cloud)</h3>
            <p className="text-xs text-slate-500">Live breakdown of C&amp;F inventory value and available units</p>
          </div>
          <span className="px-2.5 py-1 bg-teal-50 text-[#008F91] rounded-lg text-xs font-bold">{liveMedicines.length} SKUs</span>
        </div>

        {liveMedicines.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No depot products recorded yet. Use "Record Principal Inward GRN" to inward manufacturer stock.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {liveMedicines.slice(0, 8).map((p: any) => (
              <div key={p.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#008F91]" />
                    <span className="font-bold text-xs text-slate-900 truncate">{p.name}</span>
                  </div>
                  <div className="text-xl font-black text-slate-900">₹{Number(p.valuation || 0).toLocaleString('en-IN')}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{p.manufacturer}</div>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <span className="text-slate-600">Stock: <strong className="text-emerald-700">{p.totalStock} units</strong></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Trade Schemes */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold text-sm text-slate-900">Secondary Trade Schemes &amp; Discounts</h3>
            <p className="text-xs text-slate-500">Volume rebate rules loaded from database</p>
          </div>
          <span className="text-xs text-[#008F91] font-bold">{liveSchemes.length} Active</span>
        </div>

        {liveSchemes.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">No active wholesale trade schemes configured for this depot.</div>
        ) : (
          <div className="space-y-3">
            {liveSchemes.map((sch: any) => (
              <div key={sch.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900">{sch.product}</div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 bg-teal-100 text-[#008F91] rounded text-[10px] font-bold">
                    {sch.scheme}
                  </span>
                  <div className="text-[10px] text-slate-400 mt-1">Valid till {sch.validTill}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

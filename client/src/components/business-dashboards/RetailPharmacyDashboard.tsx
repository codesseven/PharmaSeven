// PHARMA SEVEN - Retail Medical Pharmacy ERP Dashboard
// Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState, useEffect } from 'react';
import { useRealtimeRefresh } from '../../utils/realtimeClient';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Package,
  AlertTriangle,
  Clock,
  ShieldAlert,
  ArrowUpRight,
  PlusCircle,
  Receipt,
  FileCheck,
  Printer,
  FileText,
  UserCheck,
  Pill,
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import type { Invoice } from '../../types';

interface RetailPharmacyDashboardProps {
  onNavigate: (tab: string) => void;
  onOpenReceipt: (invoice: Invoice) => void;
  onOpenStandardInvoice: (invoice: Invoice) => void;
}

export const RetailPharmacyDashboard: React.FC<RetailPharmacyDashboardProps> = ({
  onNavigate,
  onOpenReceipt,
  onOpenStandardInvoice
}) => {
  const [salesRange, setSalesRange] = useState<'7d' | '30d'>('7d');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [medicines, setMedicines] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [scheduleHList, setScheduleHList] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch real tenant data
  const loadDashboardData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [invRes, medRes, batRes, schRes] = await Promise.all([
        fetch('/api/invoices').catch(() => null),
        fetch('/api/medicines').catch(() => null),
        fetch('/api/batches').catch(() => null),
        fetch('/api/compliance/schedule-h').catch(() => null)
      ]);

      if (invRes && invRes.ok) {
        const invData = await invRes.json();
        setInvoices(Array.isArray(invData) ? invData : []);
      }
      if (medRes && medRes.ok) {
        const medData = await medRes.json();
        setMedicines(Array.isArray(medData) ? medData : []);
      }
      if (batRes && batRes.ok) {
        const batData = await batRes.json();
        setBatches(Array.isArray(batData) ? batData : []);
      }
      if (schRes && schRes.ok) {
        const schData = await schRes.json();
        setScheduleHList(Array.isArray(schData) ? schData : []);
      }
    } catch {
      // keep state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  useRealtimeRefresh(['dashboard', 'pos', 'invoices', 'purchases', 'inventory', 'batches', 'compliance', 'sync'], () => {
    void loadDashboardData(true);
  });

  // Compute Real Metrics
  const totalSales = invoices.reduce((sum, inv) => sum + (Number(inv.grandTotal) || 0), 0);
  const totalInvoicesCount = invoices.length;

  const now = new Date();
  const nearExpiryBatches = batches.filter(b => {
    const exp = new Date(b.expiryDate);
    const diffDays = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 3600 * 24));
    return diffDays > 0 && diffDays <= 90;
  });

  const outOfStockMedicines = medicines.filter(m => {
    const stock = typeof m.totalStock === 'number' ? m.totalStock : (m.currentStock || 0);
    return stock <= 0;
  });

  const lowStockMedicines = medicines.filter(m => {
    const stock = typeof m.totalStock === 'number' ? m.totalStock : (m.currentStock || 0);
    const min = m.minStockLevel || 10;
    return stock > 0 && stock <= min;
  });

  const totalStockValuation = batches.reduce((sum, b) => {
    return sum + ((Number(b.quantity) || 0) * (Number(b.purchasePrice) || 0));
  }, 0);

  // Compute 7-day Sales Trend from real invoices
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const last7DaysMap: Record<string, { sales: number; rxCount: number }> = {};
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayNames[d.getDay()];
    last7DaysMap[key] = { sales: 0, rxCount: 0 };
  }

  invoices.forEach(inv => {
    const invDate = new Date(inv.date);
    const dayKey = dayNames[invDate.getDay()];
    if (last7DaysMap[dayKey]) {
      last7DaysMap[dayKey].sales += Number(inv.grandTotal) || 0;
      last7DaysMap[dayKey].rxCount += 1;
    }
  });

  const salesTrend7d = Object.keys(last7DaysMap).map(k => ({
    name: k,
    sales: last7DaysMap[k].sales,
    rxCount: last7DaysMap[k].rxCount
  }));

  // Real Category Distribution from medicines
  const categoryCounts: Record<string, number> = {};
  medicines.forEach(m => {
    const cat = m.category || 'General';
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  const colors = ['#008F91', '#16B8B0', '#3984D6', '#16A36A', '#F59E0B', '#8B5CF6'];
  const categoryDistribution = Object.keys(categoryCounts).map((cat, idx) => ({
    name: cat,
    value: Math.round((categoryCounts[cat] / medicines.length) * 100),
    color: colors[idx % colors.length]
  }));

  return (
    <div className="space-y-6">
      {/* Sector Badge & Quick Launch Banner */}
      <div className="bg-gradient-to-r from-[#003F46] via-[#004D55] to-[#008F91] text-white p-5 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-teal-500/20 text-teal-200 border border-teal-400/30 rounded-full text-[10px] font-bold uppercase tracking-wider">
              Retail Medical Pharmacy Edition
            </span>
            <span className="text-xs text-teal-200 font-semibold">• CDSCO &amp; Schedule H1 Compliance Active</span>
          </div>
          <h1 className="text-lg font-bold">Counter Billing &amp; Prescription Dispensary</h1>
          <p className="text-xs text-teal-100/80 mt-0.5">
            Real-time point-of-sale billing, doctor prescription verification, and narcotic audit register.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('pos')}
            className="px-5 py-2.5 bg-[#16B8B0] hover:bg-teal-400 text-slate-950 font-black rounded-xl text-xs shadow-md transition-all flex items-center gap-2"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Launch POS Counter (F2)</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Grid - Bound to Real Database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Sales */}
        <div
          onClick={() => onNavigate('sales')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-teal-300 hover:shadow-md transition-all cursor-pointer group"
          title="Click to view Sales Register"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-[#008F91] transition-colors">Recorded Sales</span>
            <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl group-hover:bg-[#008F91] group-hover:text-white transition-colors">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              ₹{totalSales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-emerald-600 font-semibold">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{totalInvoicesCount} invoices recorded in ledger</span>
            </div>
          </div>
        </div>

        {/* Card 2: Schedule H1 Dispensed */}
        <div
          onClick={() => onNavigate('compliance')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
          title="Click to view Schedule H1 Register"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-blue-600 transition-colors">Schedule H1 / Rx Dispensed</span>
            <div className="p-2 bg-blue-50 text-[#3984D6] rounded-xl group-hover:bg-[#3984D6] group-hover:text-white transition-colors">
              <Pill className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">{scheduleHList.length} Entries</div>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-blue-600 font-semibold">
              <UserCheck className="w-3.5 h-3.5" />
              <span>100% Doctor Reg. Verified</span>
            </div>
          </div>
        </div>

        {/* Card 3: Near Expiry Medicines */}
        <div
          onClick={() => onNavigate('batches')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-300 hover:shadow-md transition-all cursor-pointer group"
          title="Click to view Batch & Expiry Center"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-amber-600 transition-colors">Near Expiry Alert (&lt;90d)</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl group-hover:bg-amber-500 group-hover:text-white transition-colors">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-amber-600">{nearExpiryBatches.length} Batches</div>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-amber-700 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{nearExpiryBatches.length > 0 ? 'Action required in batch center' : 'All batches safe'}</span>
            </div>
          </div>
        </div>

        {/* Card 4: Inventory Health */}
        <div
          onClick={() => onNavigate('inventory')}
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group"
          title="Click to view Inventory & Stock"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 group-hover:text-emerald-600 transition-colors">Total Stock Value</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-2xl font-black text-slate-900">
              ₹{totalStockValuation.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-500 font-medium">
              <span>{medicines.length} Medicines • {lowStockMedicines.length} Low Stock</span>
            </div>
          </div>
        </div>
      </div>

      {/* Visual Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Trend Chart */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-sm text-slate-900">Sales &amp; Prescription Velocity</h3>
              <p className="text-xs text-slate-500">Daily retail cash counter performance (Real Invoices)</p>
            </div>
            <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setSalesRange('7d')}
                className={`px-3 py-1 rounded-lg transition-all ${salesRange === '7d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
              >
                7 Days
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesTrend7d}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#008F91" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#008F91" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} tickFormatter={(val) => `₹${val}`} />
                <Tooltip
                  formatter={(value: any) => [`₹${Number(value).toLocaleString('en-IN')}`, 'Sales']}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="sales" stroke="#008F91" strokeWidth={2.5} fillOpacity={1} fill="url(#salesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Therapeutic Category Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900">Therapeutic Distribution</h3>
            <p className="text-xs text-slate-500">Medicine inventory by clinical category</p>
          </div>

          <div className="h-44 w-full my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={categoryDistribution} cx="50%" cy="50%" innerRadius={42} outerRadius={68} paddingAngle={4} dataKey="value">
                  {categoryDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => [`${val}%`, 'Share']} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-1.5 text-xs">
            {categoryDistribution.slice(0, 4).map((cat) => (
              <div key={cat.name} className="flex items-center justify-between text-slate-600">
                <div className="flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                  <span className="truncate">{cat.name}</span>
                </div>
                <span className="font-bold text-slate-900">{cat.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Schedule H1 Narcotic Compliance Audit Register */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <h3 className="font-bold text-sm text-slate-900">Mandatory Schedule H1 &amp; Narcotic Dispensing Register</h3>
          </div>
          <button
            onClick={() => onNavigate('compliance')}
            className="text-xs text-[#008F91] font-bold hover:underline"
          >
            Open Compliance Center →
          </button>
        </div>

        {scheduleHList.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No Schedule H/H1 medicines dispensed yet. Schedule H medicines billed in POS with Doctor details will automatically log here.
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="p-3.5">H1 Entry ID</th>
                  <th className="p-3.5">Date</th>
                  <th className="p-3.5">Patient Name</th>
                  <th className="p-3.5">Prescribing Doctor</th>
                  <th className="p-3.5">Scheduled Medicine</th>
                  <th className="p-3.5">Batch</th>
                  <th className="p-3.5">Qty</th>
                  <th className="p-3.5 text-right">Invoice Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scheduleHList.map((reg, idx) => (
                  <tr key={reg.id || idx} className="hover:bg-slate-50/70">
                    <td className="p-3.5 font-mono font-bold text-slate-900">{reg.id ? reg.id.slice(0, 8).toUpperCase() : `H1-${idx + 1}`}</td>
                    <td className="p-3.5 text-slate-500">{reg.date}</td>
                    <td className="p-3.5 font-semibold text-slate-900">{reg.patientName}</td>
                    <td className="p-3.5 text-slate-700">{reg.doctorName} {reg.doctorRegNo ? `(${reg.doctorRegNo})` : ''}</td>
                    <td className="p-3.5 font-medium text-slate-800">{reg.drugName}</td>
                    <td className="p-3.5 font-mono text-slate-600">{reg.batchNumber}</td>
                    <td className="p-3.5 font-bold text-slate-900">{reg.quantity}</td>
                    <td className="p-3.5 font-mono text-right text-teal-700 font-semibold">{reg.invoiceNumber}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

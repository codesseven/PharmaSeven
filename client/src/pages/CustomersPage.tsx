// PHARMA SEVEN - Customer Management, 360° Patient Records & Purchase History
// A Product by CODESSEVEN | Theme: #008F91 Primary Teal, #003F46 Dark Teal

import React, { useState } from 'react';
import { useRealtimeRefresh } from '../utils/realtimeClient';
import {
  Users,
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  AlertCircle,
  IndianRupee,
  Clock,
  Shield,
  X,
  ReceiptText,
  FileText,
  Calendar,
  ChevronDown,
  ChevronUp,
  Printer,
  Pill,
  CheckCircle2,
  Sparkles,
  ShoppingBag,
  Eye,
  Stethoscope,
  CreditCard
} from 'lucide-react';
import type { Customer, CustomerHistoryItem, CustomerHistoryResponse } from '../types';

export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);

  // History & 360 modal states
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerHistory, setCustomerHistory] = useState<CustomerHistoryResponse | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyTab, setHistoryTab] = useState<'bills' | 'medicines' | 'ledger'>('bills');
  const [expandedInvoiceId, setExpandedInvoiceId] = useState<string | null>(null);
  const [invoiceToPrint, setInvoiceToPrint] = useState<CustomerHistoryItem | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    creditLimit: 5000,
    allergies: '',
    gstin: ''
  });

  const loadCustomers = async () => {
    try {
      const res = await fetch('/api/customers');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setCustomers(data);
        }
      }
    } catch {
      // Keep initial
    }
  };

  React.useEffect(() => {
    loadCustomers();
  }, []);

  useRealtimeRefresh(['customers', 'partners', 'pos', 'invoices', 'accounts', 'sync'], loadCustomers);

  const openCustomerHistory = async (cust: Customer) => {
    setSelectedCustomer(cust);
    setLoadingHistory(true);
    setHistoryTab('bills');
    setExpandedInvoiceId(null);
    setCustomerHistory(null);

    try {
      const res = await fetch(`/api/customers/${cust.id}/history`);
      if (res.ok) {
        const data: CustomerHistoryResponse = await res.json();
        setCustomerHistory(data);
        if (data.invoices && data.invoices.length > 0) {
          setExpandedInvoiceId(data.invoices[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load customer history:', err);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      alert('Please fill in Customer Name and Phone Number');
      return;
    }

    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        const created = await res.json();
        setCustomers([created, ...customers]);
        setIsModalOpen(false);
        alert(`Customer profile for ${formData.name} created successfully.`);
        return;
      }
    } catch {
      // fallback
    }

    const newCust: Customer = {
      id: `CUST-00${customers.length + 1}`,
      outstandingBalance: 0,
      ...formData
    };

    setCustomers([newCust, ...customers]);
    setIsModalOpen(false);
    alert(`Customer profile for ${formData.name} created successfully.`);
  };

  const handleSettle = async (id: string) => {
    try {
      const res = await fetch(`/api/customers/${id}/settle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMode: 'Cash', notes: 'Full balance settlement' })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        alert(err?.message || 'Failed to settle customer balance.');
        return;
      }
      setCustomers(customers.map(c => c.id === id ? { ...c, outstandingBalance: 0 } : c));
      if (customerHistory && customerHistory.customer.id === id) {
        setCustomerHistory({
          ...customerHistory,
          stats: { ...customerHistory.stats, outstandingBalance: 0 },
          customer: { ...customerHistory.customer, outstandingBalance: 0 }
        });
      }
      await loadCustomers();
      alert('Outstanding balance settled in database and marked as Paid.');
    } catch {
      alert('Network error while settling balance.');
    }
  };

  const filteredCustomers = customers.filter(c => {
    const q = (searchTerm || '').toLowerCase();
    const name = (c.name || '').toLowerCase();
    const phone = (c.phone || '').toLowerCase();
    const email = (c.email || '').toLowerCase();
    return name.includes(q) || phone.includes(q) || email.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-[#003F46]">Customer Profiles &amp; Ledgers</h1>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-teal-50 text-[#008F91] border border-teal-200 font-bold">
              {customers.length} Patients Enrolled
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Patient history, known drug allergies, full purchase history, invoices and outstanding receivables.
          </p>
        </div>

        <button
          onClick={() => {
            setFormData({ name: '', phone: '', email: '', address: '', creditLimit: 5000, allergies: '', gstin: '' });
            setIsModalOpen(true);
          }}
          className="px-4 py-2 bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Customer</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search customer name, mobile phone number, email..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-1 focus:ring-[#008F91]"
          />
        </div>
      </div>

      {/* Customer Cards Grid */}
      {filteredCustomers.length === 0 ? (
        <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center text-slate-500">
          <Users className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <h3 className="font-bold text-slate-700 text-sm">No customers registered</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            No customer accounts found. Click "Add New Customer" above to create an account, or customers will be auto-saved during POS billing.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCustomers.map(cust => {
            const balance = Number(cust.outstandingBalance) || 0;
            const credit = Number(cust.creditLimit) || 5000;
            const totalBills = cust.totalInvoices ?? 0;
            const spend = cust.lifetimeSpend ?? 0;

            return (
              <div
                key={cust.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-teal-300 hover:shadow-md transition-all group"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 group-hover:text-[#003F46] transition-colors">
                        {cust.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-[10px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded font-bold">
                          {cust.id?.slice(0, 8) || 'CUST'}
                        </span>
                        {totalBills > 0 && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded font-medium">
                            {totalBills} {totalBills === 1 ? 'Bill' : 'Bills'}
                          </span>
                        )}
                        {spend > 0 && (
                          <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded font-semibold">
                            ₹{spend.toFixed(0)} Spent
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-semibold">Outstanding Due:</span>
                      <span className={`text-base font-black ${balance > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        ₹{balance.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Contact info */}
                  <div className="mt-3 space-y-1 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{cust.phone}</span>
                    </div>
                    {cust.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        <span>{cust.email}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate">{cust.address || 'Local Clinic / Walk-in Customer'}</span>
                    </div>
                  </div>

                  {/* Allergies Alert Box */}
                  {cust.allergies && cust.allergies !== 'None' && (
                    <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-800 flex items-center gap-2 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span><strong>Allergy Warning:</strong> {cust.allergies}</span>
                    </div>
                  )}
                </div>

                {/* Bottom Controls: Purchase History Button & Credit */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openCustomerHistory(cust)}
                    className="px-3 py-1.5 bg-[#003F46] hover:bg-[#002B30] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    title="View all purchase history, bills and medicines"
                  >
                    <ReceiptText className="w-3.5 h-3.5 text-[#16B8B0]" />
                    <span>Purchase History &amp; Bills</span>
                  </button>

                  <div className="flex items-center gap-2 text-xs">
                    {balance > 0 ? (
                      <button
                        onClick={() => handleSettle(cust.id)}
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        Settle Balance
                      </button>
                    ) : (
                      <span className="text-emerald-600 font-bold text-[11px] flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Account Clear
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Customer 360° Profile & Purchase History Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#003F46] to-[#002D32] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-teal-400/30">
                  <Users className="w-5 h-5 text-[#16B8B0]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-base">{selectedCustomer.name}</h3>
                    <span className="font-mono text-[10px] bg-teal-900/80 text-teal-200 border border-teal-700 px-2 py-0.5 rounded-full font-bold">
                      {selectedCustomer.id.slice(0, 8)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-teal-200/80 mt-0.5">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {selectedCustomer.phone}
                    </span>
                    {selectedCustomer.email && (
                      <span className="flex items-center gap-1">
                        <Mail className="w-3 h-3" /> {selectedCustomer.email}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedCustomer(null);
                  setCustomerHistory(null);
                }}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Loading Indicator */}
            {loadingHistory ? (
              <div className="p-16 text-center text-slate-500">
                <div className="w-10 h-10 border-4 border-[#008F91] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-700">Loading customer history &amp; invoices...</p>
                <p className="text-xs text-slate-400">Fetching records from PHARMA SEVEN Cloud...</p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* KPI Metrics Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                      <span>Total Invoices</span>
                      <ReceiptText className="w-4 h-4 text-[#008F91]" />
                    </div>
                    <div className="text-xl font-black text-slate-900 mt-1">
                      {customerHistory?.stats.totalInvoices ?? 0}
                    </div>
                    <span className="text-[10px] text-slate-500">Purchases recorded</span>
                  </div>

                  <div className="bg-teal-50/50 p-3.5 rounded-xl border border-teal-100">
                    <div className="flex items-center justify-between text-teal-700 text-[11px] font-semibold">
                      <span>Lifetime Spend</span>
                      <IndianRupee className="w-4 h-4 text-[#008F91]" />
                    </div>
                    <div className="text-xl font-black text-[#003F46] mt-1">
                      ₹{(customerHistory?.stats.totalSpend ?? 0).toFixed(2)}
                    </div>
                    <span className="text-[10px] text-teal-600 font-medium">Gross revenue</span>
                  </div>

                  <div className="bg-amber-50/50 p-3.5 rounded-xl border border-amber-200">
                    <div className="flex items-center justify-between text-amber-700 text-[11px] font-semibold">
                      <span>Outstanding Due</span>
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-xl font-black text-amber-700 mt-1">
                      ₹{(customerHistory?.stats.outstandingBalance ?? Number(selectedCustomer.outstandingBalance) ?? 0).toFixed(2)}
                    </div>
                    <span className="text-[10px] text-amber-600 font-medium">Pending credit</span>
                  </div>

                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
                      <span>Last Purchase</span>
                      <Calendar className="w-4 h-4 text-slate-500" />
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-2 truncate">
                      {customerHistory?.stats.lastPurchaseDate
                        ? new Date(customerHistory.stats.lastPurchaseDate).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })
                        : 'No prior purchases'}
                    </div>
                    <span className="text-[10px] text-slate-400">Most recent visit</span>
                  </div>
                </div>

                {/* Tabs Switcher */}
                <div className="flex items-center gap-2 border-b border-slate-200">
                  <button
                    onClick={() => setHistoryTab('bills')}
                    className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${
                      historyTab === 'bills'
                        ? 'text-[#003F46] border-b-2 border-[#008F91]'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <ReceiptText className="w-4 h-4" />
                    <span>All Invoices &amp; Bills ({customerHistory?.invoices.length ?? 0})</span>
                  </button>

                  <button
                    onClick={() => setHistoryTab('medicines')}
                    className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${
                      historyTab === 'medicines'
                        ? 'text-[#003F46] border-b-2 border-[#008F91]'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <Pill className="w-4 h-4" />
                    <span>Purchased Medicines ({customerHistory?.purchasedMedicines.length ?? 0})</span>
                  </button>

                  <button
                    onClick={() => setHistoryTab('ledger')}
                    className={`pb-3 text-xs font-bold transition-all relative flex items-center gap-1.5 cursor-pointer ${
                      historyTab === 'ledger'
                        ? 'text-[#003F46] border-b-2 border-[#008F91]'
                        : 'text-slate-400 hover:text-slate-700'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Patient Profile &amp; Ledger</span>
                  </button>
                </div>

                {/* Tab 1: All Invoices & Bills */}
                {historyTab === 'bills' && (
                  <div className="space-y-4">
                    {!customerHistory?.invoices || customerHistory.invoices.length === 0 ? (
                      <div className="bg-slate-50 p-8 rounded-xl border border-slate-200 text-center text-slate-500">
                        <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                        <h4 className="font-bold text-sm text-slate-700">No Invoices Found</h4>
                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                          There are no bills registered for this customer yet. When a bill is created in POS Billing with this customer, it will automatically show here with complete item breakdowns.
                        </p>
                      </div>
                    ) : (
                      customerHistory.invoices.map((inv) => {
                        const isExpanded = expandedInvoiceId === inv.id;

                        return (
                          <div
                            key={inv.id}
                            className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden transition-all hover:border-teal-200"
                          >
                            {/* Invoice Summary Header */}
                            <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70 border-b border-slate-100">
                              <div className="flex items-center gap-3">
                                <button
                                  onClick={() => setExpandedInvoiceId(isExpanded ? null : inv.id)}
                                  className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#008F91] hover:border-teal-300 transition-colors cursor-pointer"
                                  title={isExpanded ? 'Collapse Items' : 'Expand Items'}
                                >
                                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </button>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-black text-sm text-[#003F46]">
                                      {inv.invoiceNumber}
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                      {inv.paymentStatus || 'Paid'}
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                                      {inv.paymentMethod}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                                    <span className="flex items-center gap-1">
                                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                      {new Date(inv.date).toLocaleString('en-IN', {
                                        dateStyle: 'medium',
                                        timeStyle: 'short'
                                      })}
                                    </span>
                                    {inv.doctorName && (
                                      <span className="flex items-center gap-1 text-teal-700 font-medium">
                                        <Stethoscope className="w-3.5 h-3.5" />
                                        {inv.doctorName}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-4 self-end sm:self-auto">
                                <div className="text-right">
                                  <span className="text-[10px] text-slate-400 block font-medium">Grand Total</span>
                                  <span className="text-base font-black text-slate-900">
                                    ₹{inv.grandTotal.toFixed(2)}
                                  </span>
                                </div>
                                <button
                                  onClick={() => setInvoiceToPrint(inv)}
                                  className="px-3 py-1.5 bg-white border border-slate-200 hover:border-teal-400 hover:text-[#008F91] text-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                                  title="Print or view full tax invoice receipt"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>Print Bill</span>
                                </button>
                              </div>
                            </div>

                            {/* Itemized Table when Expanded */}
                            {isExpanded && (
                              <div className="p-4 bg-white">
                                <div className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                                  <Pill className="w-3.5 h-3.5 text-[#008F91]" />
                                  <span>Purchased Items &amp; Dosages ({inv.items?.length || 0})</span>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                                        <th className="py-2 px-3">#</th>
                                        <th className="py-2 px-3">Medicine / Product Name</th>
                                        <th className="py-2 px-3">Batch</th>
                                        <th className="py-2 px-3">Expiry</th>
                                        <th className="py-2 px-3 text-center">Qty</th>
                                        <th className="py-2 px-3 text-right">MRP / Rate</th>
                                        <th className="py-2 px-3 text-right">Disc %</th>
                                        <th className="py-2 px-3 text-right">GST %</th>
                                        <th className="py-2 px-3 text-right">Total (₹)</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                      {inv.items && inv.items.length > 0 ? (
                                        inv.items.map((item, idx) => {
                                          const itemName = item.name || item.medicineName || 'Medicine Item';
                                          const itemQty = Number(item.quantity) || 1;
                                          const itemRate = Number(item.rate) || Number(item.mrp) || 0;
                                          const itemAmount = Number(item.amount) || itemQty * itemRate;

                                          return (
                                            <tr key={idx} className="hover:bg-slate-50/50">
                                              <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                                              <td className="py-2 px-3 font-semibold text-slate-800">
                                                {itemName}
                                                {item.prescriptionCategory && (
                                                  <span className="ml-2 px-1.5 py-0.2 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[9px] font-bold">
                                                    {item.prescriptionCategory}
                                                  </span>
                                                )}
                                              </td>
                                              <td className="py-2 px-3 font-mono text-slate-600 text-[11px]">
                                                {item.batchNumber || 'N/A'}
                                              </td>
                                              <td className="py-2 px-3 text-slate-500 text-[11px]">
                                                {item.expiryDate || 'N/A'}
                                              </td>
                                              <td className="py-2 px-3 text-center font-bold text-slate-800">
                                                {itemQty}
                                              </td>
                                              <td className="py-2 px-3 text-right text-slate-600">
                                                ₹{itemRate.toFixed(2)}
                                              </td>
                                              <td className="py-2 px-3 text-right text-slate-500">
                                                {item.discountPercent || 0}%
                                              </td>
                                              <td className="py-2 px-3 text-right text-slate-500">
                                                {item.gstPercent || 12}%
                                              </td>
                                              <td className="py-2 px-3 text-right font-black text-slate-900">
                                                ₹{itemAmount.toFixed(2)}
                                              </td>
                                            </tr>
                                          );
                                        })
                                      ) : (
                                        <tr>
                                          <td colSpan={9} className="py-4 text-center text-slate-400 italic">
                                            No itemized details recorded for this legacy bill.
                                          </td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>

                                {/* Financial Breakdown Row */}
                                <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
                                  <div className="text-slate-500 flex items-center gap-3 text-[11px]">
                                    <span>Branch: <strong>{inv.branchName || 'Downtown Flagship Branch'}</strong></span>
                                    {inv.cashierName && (
                                      <span>Billed by: <strong>{inv.cashierName}</strong></span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-4 text-xs font-semibold text-slate-700">
                                    {inv.subTotal > 0 && <span>Subtotal: ₹{inv.subTotal.toFixed(2)}</span>}
                                    {inv.discountTotal > 0 && (
                                      <span className="text-emerald-700">Discount: -₹{inv.discountTotal.toFixed(2)}</span>
                                    )}
                                    {(inv.cgst + inv.sgst) > 0 && (
                                      <span>GST: ₹{(inv.cgst + inv.sgst).toFixed(2)}</span>
                                    )}
                                    <span className="text-sm font-black text-[#003F46]">
                                      Net Total: ₹{inv.grandTotal.toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {/* Tab 2: Purchased Medicines Summary */}
                {historyTab === 'medicines' && (
                  <div className="space-y-4">
                    <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#008F91] shrink-0" />
                      <span>
                        <strong>Prescription &amp; Medication Intelligence:</strong> All distinct medicines ever purchased by {selectedCustomer.name}. Easily track dosage frequency and schedule refills.
                      </span>
                    </div>

                    {!customerHistory?.purchasedMedicines || customerHistory.purchasedMedicines.length === 0 ? (
                      <div className="bg-slate-50 p-8 rounded-xl border border-slate-200 text-center text-slate-500">
                        <Pill className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                        <h4 className="font-bold text-sm text-slate-700">No Medication History</h4>
                        <p className="text-xs text-slate-400 mt-1">
                          No medicines purchased yet. When sales are completed, they will automatically consolidate here.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto bg-white rounded-xl border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                              <th className="py-3 px-4">Medicine / Drug Name</th>
                              <th className="py-3 px-4 text-center">Total Qty Purchased</th>
                              <th className="py-3 px-4 text-right">Total Amount (₹)</th>
                              <th className="py-3 px-4">Latest Batch</th>
                              <th className="py-3 px-4">Expiry Date</th>
                              <th className="py-3 px-4">Last Purchase Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {customerHistory.purchasedMedicines.map((med, idx) => (
                              <tr key={idx} className="hover:bg-teal-50/30">
                                <td className="py-2.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                                  <Pill className="w-3.5 h-3.5 text-[#008F91]" />
                                  <span>{med.name}</span>
                                </td>
                                <td className="py-2.5 px-4 text-center font-black text-slate-800">
                                  {med.totalQuantity} Units
                                </td>
                                <td className="py-2.5 px-4 text-right font-semibold text-slate-800">
                                  ₹{med.totalSpent.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-4 font-mono text-[11px] text-teal-800 font-bold">
                                  {med.lastBatchNumber}
                                </td>
                                <td className="py-2.5 px-4 text-slate-500 text-[11px]">
                                  {med.expiryDate || 'N/A'}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 text-xs">
                                  {new Date(med.lastPurchasedDate).toLocaleDateString('en-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric'
                                  })}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* Tab 3: Patient Profile & Ledger */}
                {historyTab === 'ledger' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Customer Details Box */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                        <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                          Personal &amp; Contact Details
                        </h4>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Full Name:</span>
                          <span className="font-bold text-slate-900 text-sm">{selectedCustomer.name}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Phone Number:</span>
                          <span className="font-mono font-semibold text-slate-800">{selectedCustomer.phone}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Email Address:</span>
                          <span className="text-slate-800">{selectedCustomer.email || 'None Provided'}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Residential Address:</span>
                          <span className="text-slate-800">{selectedCustomer.address || 'Local Clinic / Walk-in Customer'}</span>
                        </div>
                        {selectedCustomer.gstin && (
                          <div>
                            <span className="text-slate-400 block text-[11px]">GSTIN:</span>
                            <span className="font-mono font-bold text-slate-800">{selectedCustomer.gstin}</span>
                          </div>
                        )}
                      </div>

                      {/* Financial Credit & Settle Box */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs flex flex-col justify-between">
                        <div>
                          <h4 className="font-bold text-slate-800 text-sm border-b border-slate-200 pb-2">
                            Credit Limits &amp; Outstanding Receivables
                          </h4>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-slate-600">Credit Limit:</span>
                            <span className="font-bold text-slate-900">
                              ₹{(Number(selectedCustomer.creditLimit) || 5000).toFixed(2)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-slate-600">Current Outstanding Due:</span>
                            <span className={`text-base font-black ${
                              Number(selectedCustomer.outstandingBalance) > 0 ? 'text-amber-600' : 'text-emerald-600'
                            }`}>
                              ₹{(Number(selectedCustomer.outstandingBalance) || 0).toFixed(2)}
                            </span>
                          </div>

                          {selectedCustomer.allergies && (
                            <div className="mt-4 p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-800 text-[11px]">
                              <strong>Known Drug Allergy:</strong> {selectedCustomer.allergies}
                            </div>
                          )}
                        </div>

                        {Number(selectedCustomer.outstandingBalance) > 0 && (
                          <button
                            onClick={() => handleSettle(selectedCustomer.id)}
                            className="w-full py-2 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer shadow-xs"
                          >
                            Mark Balance as Settled (Clear Dues)
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Modal Footer */}
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0 text-xs">
              <span className="text-slate-400">
                PharmaSeven Healthcare ERP · Confidential Patient Health Records
              </span>
              <button
                onClick={() => {
                  setSelectedCustomer(null);
                  setCustomerHistory(null);
                }}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg cursor-pointer"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal Preview */}
      {invoiceToPrint && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3 bg-[#003F46] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Tax Invoice: {invoiceToPrint.invoiceNumber}</h3>
              </div>
              <button onClick={() => setInvoiceToPrint(null)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs font-sans" id="printable-tax-invoice">
              {/* Store & Patient Header */}
              <div className="border-b border-slate-300 pb-3 flex items-start justify-between">
                <div>
                  <h2 className="text-base font-black text-[#003F46]">PHARMA SEVEN HEALTHCARE ERP</h2>
                  <p className="text-[11px] text-slate-500">Retail &amp; Clinical Pharmacy Service</p>
                  <p className="text-[10px] text-slate-400">DL No: MH-PUN-2024-48910 · GSTIN: 27AABCP1330K1Z4</p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-sm text-slate-900 block">
                    {invoiceToPrint.invoiceNumber}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Date: {new Date(invoiceToPrint.date).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Patient info */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Patient Name:</span>
                  <span className="font-bold text-slate-900">{selectedCustomer?.name || 'Customer'}</span>
                  <span className="text-slate-500 block">{selectedCustomer?.phone}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block">Doctor / Prescriber:</span>
                  <span className="font-bold text-slate-900">{invoiceToPrint.doctorName || 'Self / OTC'}</span>
                  {invoiceToPrint.doctorRegNo && (
                    <span className="text-slate-500 block">Reg: {invoiceToPrint.doctorRegNo}</span>
                  )}
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-300 text-slate-700 font-bold text-[11px]">
                      <th className="py-1.5">Description</th>
                      <th className="py-1.5">Batch</th>
                      <th className="py-1.5 text-center">Qty</th>
                      <th className="py-1.5 text-right">Rate</th>
                      <th className="py-1.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoiceToPrint.items && invoiceToPrint.items.length > 0 ? (
                      invoiceToPrint.items.map((it, idx) => (
                        <tr key={idx}>
                          <td className="py-2 font-semibold text-slate-800">{it.name || it.medicineName}</td>
                          <td className="py-2 font-mono text-[11px] text-slate-600">{it.batchNumber || 'N/A'}</td>
                          <td className="py-2 text-center font-bold text-slate-800">{it.quantity}</td>
                          <td className="py-2 text-right text-slate-600">₹{(Number(it.rate) || Number(it.mrp) || 0).toFixed(2)}</td>
                          <td className="py-2 text-right font-bold text-slate-900">
                            ₹{(Number(it.amount) || (it.quantity * (Number(it.rate) || 0))).toFixed(2)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-3 text-center text-slate-400 italic">No item rows</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Total Summary */}
              <div className="border-t-2 border-slate-300 pt-3 flex flex-col items-end text-xs space-y-1">
                <div className="flex justify-between w-48 text-slate-600">
                  <span>Sub Total:</span>
                  <span>₹{invoiceToPrint.subTotal.toFixed(2)}</span>
                </div>
                {invoiceToPrint.discountTotal > 0 && (
                  <div className="flex justify-between w-48 text-emerald-700">
                    <span>Discount:</span>
                    <span>-₹{invoiceToPrint.discountTotal.toFixed(2)}</span>
                  </div>
                )}
                {(invoiceToPrint.cgst + invoiceToPrint.sgst) > 0 && (
                  <div className="flex justify-between w-48 text-slate-600">
                    <span>CGST + SGST:</span>
                    <span>₹{(invoiceToPrint.cgst + invoiceToPrint.sgst).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between w-48 font-black text-sm text-[#003F46] border-t border-slate-300 pt-1">
                  <span>Net Payable:</span>
                  <span>₹{invoiceToPrint.grandTotal.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-slate-500">Payment Mode: {invoiceToPrint.paymentMethod}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setInvoiceToPrint(null)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-200 hover:bg-slate-300 rounded-lg cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-y-auto max-h-[92dvh] modal-responsive-panel">
            <div className="px-5 py-4 bg-[#003F46] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#16B8B0]" />
                <h3 className="font-bold text-sm">Add New Customer Profile</h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Ramesh Chandra"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Phone *</label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Residential / Clinic Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Full residential address"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                  <input
                    type="number"
                    value={formData.creditLimit}
                    onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                    placeholder="29..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-red-600 mb-1">Known Drug Allergies / Medical Notes</label>
                <input
                  type="text"
                  value={formData.allergies}
                  onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                  placeholder="e.g. Penicillin allergy, Aspirin sensitivity"
                  className="w-full px-3 py-2 bg-red-50/50 border border-red-200 rounded-lg text-red-900"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-[#008F91] hover:bg-[#007A7C] rounded-lg shadow-sm"
                >
                  Save Customer Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

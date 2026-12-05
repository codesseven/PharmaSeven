// PHARMA SEVEN – Official Public Features, Capabilities & Subscription Plans Showcase
// Developed by CODESSEVEN | Smart Pharmacy. Smarter Business.
// Publicly accessible to prospective customers, clients, chemist associations, and distributors.

import React, { useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Receipt,
  Boxes,
  ShoppingCart,
  BarChart2,
  BellRing,
  Truck,
  Building2,
  ArrowRightLeft,
  Pill,
  Clock,
  Smartphone,
  FileText,
  Users,
  Check,
  X,
  ChevronRight,
  Star,
  HelpCircle,
  Phone,
  Mail,
  MapPin,
  Layers,
  Zap,
  Database,
  WifiOff,
  Printer,
  QrCode,
  Award,
  ArrowRight,
  TrendingUp,
  CreditCard,
  Laptop,
  Store,
  ChevronDown,
  Info
} from 'lucide-react';

interface PublicShowcasePageProps {
  onBackToLogin?: () => void;
  onSelectPlan?: (planId: string) => void;
}

export const PublicShowcasePage: React.FC<PublicShowcasePageProps> = ({
  onBackToLogin,
  onSelectPlan
}) => {
  // Billing Cycle Toggle: Annual (Save 20%) vs Monthly
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');

  // Active Feature Category
  const [activeCategory, setActiveCategory] = useState<'retail' | 'wholesale' | 'combined' | 'offline'>(
    'retail'
  );

  // FAQ Accordion State
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const handleStartTrial = (planId: string) => {
    localStorage.setItem('selected_registration_plan', planId);
    if (onSelectPlan) {
      onSelectPlan(planId);
    } else {
      window.location.hash = '#/login?register=true';
    }
  };

  const handleSignIn = () => {
    if (onBackToLogin) {
      onBackToLogin();
    } else {
      window.location.hash = '#/login';
    }
  };

  // Subscription Plans Data
  const subscriptionPlans = [
    {
      id: 'PLAN-RETAIL-STARTER',
      name: 'Retail Starter',
      tagline: 'Ideal for independent chemists & rural dispensaries',
      monthlyPrice: 999,
      annualPrice: 799, // per month, billed annually
      badge: 'Single Counter',
      badgeColor: 'bg-slate-100 text-slate-700 border-slate-200',
      popular: false,
      terminals: 'Up to 2 Counter Terminals',
      stores: '1 Retail Medical Store',
      features: [
        'High-Speed 3-Sec POS Counter Billing',
        'Barcode Gun & Thermal Receipt (80mm/58mm)',
        'Basic FEFO Batch & Expiry Radar Alerts',
        'GSTR-1 Sales Summary Tax Reports',
        'Customer Udhaari Khata (up to 500 records)',
        '100% Offline-First Billing Resilience',
        'Standard Email & Chat Support'
      ],
      notIncluded: [
        'Automated Schedule H & H1 Narcotic Registers',
        'WhatsApp Direct Digital Invoicing',
        'Wholesale B2B Distribution Module',
        'Multi-Business Workspace Switcher'
      ]
    },
    {
      id: 'PLAN-RETAIL-PRO',
      name: 'Retail Professional',
      tagline: 'Built for high-volume retail pharmacies & medical stores',
      monthlyPrice: 1499,
      annualPrice: 1199,
      badge: '⭐ Most Popular',
      badgeColor: 'bg-emerald-500 text-white border-emerald-400',
      popular: true,
      terminals: 'Up to 5 Multi-Counter Terminals',
      stores: '1 High-Volume Pharmacy Store',
      features: [
        'Everything in Retail Starter',
        'Unlimited POS Counter Billing & Barcodes',
        'Strict Schedule H, H1 & Narcotic Digital Registers',
        'Direct WhatsApp Invoice Sharing to Patients',
        'Automated Doctor & Prescription Archiving',
        'Full GST Suite (GSTR-1, GSTR-2, GSTR-3B Excel/JSON)',
        'Unlimited Customer Udhaari Khata & Reminders',
        'Sales Representative & Staff RBAC Permissions',
        'Priority Phone, Remote Desktop & WhatsApp Support'
      ],
      notIncluded: [
        'Wholesale B2B Distribution Module',
        'Form 20B/21B Wholesale License Oversight'
      ]
    },
    {
      id: 'PLAN-DISTRIBUTOR-B2B',
      name: 'Wholesale Distributor',
      tagline: 'Full enterprise suite for pharma stockists & C&F agencies',
      monthlyPrice: 2499,
      annualPrice: 1999,
      badge: 'Wholesale & B2B',
      badgeColor: 'bg-teal-700 text-white border-teal-600',
      popular: false,
      terminals: 'Up to 10 Warehouse Terminals',
      stores: '1 Wholesale B2B Enterprise',
      features: [
        'Wholesale B2B Invoicing with Form 20B/21B',
        'Mandatory Chemist Drug License & GSTIN Validation',
        'Multi-Depot & Central Warehouse Management',
        'Route-wise Delivery Logistics & Dispatch Manifests',
        'PTR, PTS Pricing Rules & Trade Schemes (e.g. 10+1)',
        'Retailer Credit Limits & Aging Ledger Analytics',
        'Bulk Stock Inwarding from Pharma Manufacturers',
        'Multi-counter Warehouse Barcode Scanning',
        'Dedicated Technical Account Specialist'
      ],
      notIncluded: [
        'Retail Chemist Patient Counter Billing',
        'Patient Prescription Archiving'
      ]
    },
    {
      id: 'PLAN-COMBINED-ENTERPRISE',
      name: 'Combined Enterprise',
      tagline: 'Dual Workspace: Retail Pharmacy + Wholesale Distributor',
      monthlyPrice: 3499,
      annualPrice: 2799,
      badge: '👑 Ultimate Value',
      badgeColor: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-amber-400 shadow-xs',
      popular: false,
      terminals: 'Up to 15 Terminals (Counter + Godown)',
      stores: 'Retail Store + Wholesale Depot',
      features: [
        'BOTH Independent Workspaces in 1 Subscription',
        'Instant 1-Click Workspace Switcher (0.5s Transition)',
        'Permanent Dual Identity (PS-RET & PS-DIS)',
        'All Retail Pharmacy Professional Features',
        'All Wholesale B2B Distributor Features',
        'Authorized Cross-Business Stock Transfers',
        'Consolidated Master Financial Analytics',
        'Separate GSTIN & Drug License Compliance',
        'Dedicated VIP Account Manager & 24/7 Phone Line'
      ],
      notIncluded: []
    }
  ];

  // FAQ Items
  const faqItems = [
    {
      question: 'Do I need a continuous internet connection to generate bills?',
      answer:
        'No! PharmaSeven is engineered with an advanced 100% Offline-First architecture. When your internet fails or slows down, billing never stops. Bills, batch lookups, and customer searches operate seamlessly using local storage, and automatically sync to the secure cloud the moment connectivity returns.'
    },
    {
      question: 'How does the Combined Plan work for owners with both Retail and Wholesale businesses?',
      answer:
        'Under the Combined Plan, a single owner account receives both a permanent Retail Business ID (e.g., PS-RET-000127) and a Distributor Business ID (e.g., PS-DIS-000127). You get independent dashboards, separate inventories, separate drug licenses (20/21 vs 20B/21B), and separate GST filings, accessible instantly via our 1-click Workspace Switcher without logging out.'
    },
    {
      question: 'Can I import my existing medicine stock and customer data from Excel?',
      answer:
        'Yes. PharmaSeven provides built-in 1-click CSV/Excel import tools. You can migrate your current medicine inventory, batch numbers, expiry dates, purchase rates, MRP, and customer khata balances in less than 5 minutes.'
    },
    {
      question: 'Is PharmaSeven compliant with CDSCO and FDA drug licensing requirements?',
      answer:
        'Yes, 100%. PharmaSeven automatically generates CDSCO-compliant Schedule H, Schedule H1, and Schedule X Narcotic sale registers with doctor registration numbers, patient names, and digital prescription tracking, protecting your pharmacy from regulatory audits.'
    },
    {
      question: 'What hardware devices and printers does PharmaSeven support?',
      answer:
        'PharmaSeven works seamlessly with standard USB and Bluetooth barcode scanners, 80mm and 58mm thermal receipt printers, standard A4/A5 laser and inkjet printers, cash drawers, and touch POS terminals on Windows, Mac, iPad, Android tablets, and smartphones.'
    },
    {
      question: 'How do I start a free trial, and is a credit card required?',
      answer:
        'You can start a 14-day fully featured Enterprise Free Trial immediately. No credit card or advance payment is required. Simply register your medical store or distributor agency and start billing within 2 minutes.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F5FAFA] text-slate-800 font-sans flex flex-col antialiased selection:bg-[#008F91] selection:text-white">
      {/* ===================================================================== */}
      {/* 1. TOP STICKY ENTERPRISE SHOWCASE NAVBAR                              */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-8 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <div className="w-10 h-10 rounded-xl bg-[#003F46] p-1.5 flex items-center justify-center border border-teal-500/30 shadow-xs">
            <img
              src="/pharmaseven-icon.png"
              alt="PharmaSeven Logo"
              className="w-full h-full object-contain filter brightness-110"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-black tracking-tight text-[#003F46]">PHARMA SEVEN</span>
              <span className="text-[10px] font-bold bg-[#FF8A00] text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                ERP 2.0
              </span>
            </div>
            <p className="text-[10px] font-bold tracking-wider text-teal-700 uppercase font-mono">
              BY CODESSEVEN
            </p>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-600">
          <button
            onClick={() => {
              const el = document.getElementById('modules-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="hover:text-[#008F91] transition-colors cursor-pointer"
          >
            Features & Modules
          </button>
          <button
            onClick={() => {
              const el = document.getElementById('pricing-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="hover:text-[#008F91] transition-colors cursor-pointer"
          >
            Subscription Plans
          </button>
          <button
            onClick={() => {
              const el = document.getElementById('comparison-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="hover:text-[#008F91] transition-colors cursor-pointer"
          >
            Plan Comparison
          </button>
          <button
            onClick={() => {
              const el = document.getElementById('faq-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="hover:text-[#008F91] transition-colors cursor-pointer"
          >
            FAQs
          </button>
          <button
            onClick={() => {
              const el = document.getElementById('company-section');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            className="hover:text-[#008F91] transition-colors cursor-pointer"
          >
            About CODESSEVEN
          </button>
        </nav>

        {/* Quick Action CTAs */}
        <div className="flex items-center gap-2.5">
          <a
            href="tel:+919822077889"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold hover:bg-teal-100 transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#008F91]" />
            <span>+91 98220 77889</span>
          </a>

          <button
            onClick={handleSignIn}
            className="px-4 py-2 rounded-xl text-slate-700 hover:text-slate-900 hover:bg-slate-100 text-xs font-bold transition-all cursor-pointer"
          >
            Sign In
          </button>

          <button
            onClick={() => handleStartTrial('PLAN-RETAIL-PRO')}
            className="px-4 py-2 rounded-xl bg-[#008F91] hover:bg-[#007A7C] text-white text-xs font-bold transition-all shadow-md hover:shadow-teal-900/20 flex items-center gap-1.5 cursor-pointer"
          >
            <span>Start Free Trial</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* 2. HERO PRESENTATION & VALUE PROPOSITION                               */}
      {/* ===================================================================== */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#003F46] via-[#004B54] to-[#00383E] text-white py-16 sm:py-24 px-4 sm:px-8">
        {/* Glow Spheres */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#008F91]/25 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-[#FF8A00]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-6xl mx-auto text-center space-y-6 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-teal-200 shadow-inner">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>PharmaSeven SaaS Platform 2.0 • Complete Healthcare ERP</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight max-w-4xl mx-auto">
            <span className="text-white">Smart Pharmacy. </span>
            <span className="text-[#FF8A00]">Smarter Business.</span>
          </h1>

          <p className="text-sm sm:text-lg text-teal-100/90 max-w-3xl mx-auto font-medium leading-relaxed">
            The next-generation, offline-first operating system for India's <strong>Retail Pharmacies</strong>,{' '}
            <strong>Wholesale Distributors</strong>, and <strong>Multi-Business Pharma Groups</strong>. Fast, CDSCO-compliant, and built for uninterrupted 24/7 billing.
          </p>

          {/* High-Trust Value Badges */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-2 text-xs font-semibold text-teal-100">
            <span className="px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>100% CDSCO / FDA Compliant</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>3-Second GST POS Billing</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 flex items-center gap-1.5">
              <WifiOff className="w-3.5 h-3.5 text-teal-300" />
              <span>100% Offline-First (Zero Dropout)</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>WhatsApp Direct Digital Receipts</span>
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-xs border border-white/15 flex items-center gap-1.5">
              <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
              <span>Instant Workspace Switching</span>
            </span>
          </div>

          {/* Hero CTAs */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <button
              onClick={() => handleStartTrial('PLAN-RETAIL-PRO')}
              className="w-full sm:w-auto px-8 py-4 bg-[#FF8A00] hover:bg-[#E67C00] text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-xl hover:shadow-orange-950/40 transition-all flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Sparkles className="w-5 h-5" />
              <span>Start 14-Day Free Trial</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                const el = document.getElementById('pricing-section');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full sm:w-auto px-8 py-4 bg-white/10 hover:bg-white/15 text-white font-bold text-sm sm:text-base rounded-2xl border border-white/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <CreditCard className="w-4 h-4 text-teal-300" />
              <span>Explore Pricing Plans</span>
            </button>
          </div>

          {/* Small Guarantee note */}
          <p className="text-xs text-teal-200/70 pt-2 font-medium">
            No credit card required • Instant 2-minute activation • Free WhatsApp & Phone onboarding
          </p>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. PLATFORM METRICS & HIGHLIGHTS STRIP                                */}
      {/* ===================================================================== */}
      <section className="bg-white border-b border-slate-200 py-6 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div className="p-3">
            <p className="text-2xl sm:text-3xl font-black text-[#003F46]">147+</p>
            <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">Pharmacies & Stores</p>
          </div>
          <div className="p-3 border-l border-slate-200">
            <p className="text-2xl sm:text-3xl font-black text-[#008F91]">58+</p>
            <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">Wholesale Distributors</p>
          </div>
          <div className="p-3 border-l border-slate-200">
            <p className="text-2xl sm:text-3xl font-black text-emerald-700">99.99%</p>
            <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">Offline Billing Uptime</p>
          </div>
          <div className="p-3 border-l border-slate-200">
            <p className="text-2xl sm:text-3xl font-black text-amber-600">&lt; 3 Sec</p>
            <p className="text-xs font-semibold text-slate-500 mt-1 uppercase tracking-wider">Checkout Speed</p>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. COMPREHENSIVE FEATURES & MODULES SHOWCASE                          */}
      {/* ===================================================================== */}
      <section id="modules-section" className="py-16 sm:py-20 px-4 sm:px-8 max-w-7xl mx-auto w-full space-y-12">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#008F91] bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
            Comprehensive Capabilities
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Engineered Specifically for Pharmaceutical Commerce
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
            From counter patient billing to multi-warehouse drug dispatch, PharmaSeven provides dedicated modules without cluttering your daily workflows.
          </p>
        </div>

        {/* Module Switcher Tabs */}
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 bg-slate-100 rounded-2xl max-w-2xl mx-auto border border-slate-200">
          {[
            { id: 'retail', label: 'Retail Chemist POS', icon: Receipt },
            { id: 'wholesale', label: 'Wholesale B2B Depot', icon: Truck },
            { id: 'combined', label: 'Combined Workspace', icon: ArrowRightLeft },
            { id: 'offline', label: 'Offline Architecture', icon: WifiOff }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeCategory === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#003F46] text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-teal-300' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* =================================================================== */}
        {/* TAB A: RETAIL CHEMIST FEATURES                                      */}
        {/* =================================================================== */}
        {activeCategory === 'retail' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#008F91] flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">3-Second Counter POS Billing</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Lightning fast checkout with instant F2 shortcut, USB barcode gun scanning, generic salt substitutions, and custom discount calculation.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> F2 Full-screen Quick POS Mode
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> 80mm / 58mm Thermal &amp; A4 Invoices
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Boxes className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">FEFO Automated Expiry Radar</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                First-Expiry-First-Out logic automatically selects the closest expiry batch. Visual badges alert you 90/60/30 days before expiration.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Zero Negative Billing Protection
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Supplier Expiry Return Manifests
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Schedule H, H1 &amp; Narcotic Registers</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Automatic generation of mandatory CDSCO statutory registers. Mandates doctor registration number and patient mobile logging.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> 1-Click FDA Inspection PDF Export
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Prescription Photo Upload &amp; Archival
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Direct WhatsApp Digital Billing</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Send beautiful branded PDF invoices directly to customer WhatsApp with 1 click. Save up to 70% in thermal receipt paper rolls.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Direct WhatsApp Web Integration
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> SMS Payment Reminders for Khata
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Customer Khata &amp; Credit Ledger</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Manage regular patients, credit limits, outstanding balances, and partial cash/UPI settlements with complete audit trail.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Automated Credit Limit Blockers
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Family Medicine History Lookup
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <FileText className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Complete GST &amp; Accounting Suite</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Automated HSN code matching, CGST, SGST, IGST tax breakdown, and instant 1-click GSTR-1, GSTR-2, and GSTR-3B Excel/JSON filing export.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> CA-Ready Excel &amp; Tally Export
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Supplier Purchase GSTR-2 Reconciliation
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB B: WHOLESALE DISTRIBUTOR FEATURES                               */}
        {/* =================================================================== */}
        {activeCategory === 'wholesale' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 text-[#008F91] flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Wholesale B2B Billing (Form 20B/21B)</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Wholesale tax invoices with mandatory buyer drug license numbers (20B/21B), verified GSTIN, pack box sizing, and scheme computations.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Automatic License Expiry Blocker
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> B2B Credit Term Enforcement
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Multi-Depot &amp; Warehouse Tracking</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Track pharmaceutical stock across central godowns, cold storage units, and regional depots with real-time transfer manifests.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Bin &amp; Rack Location Management
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Cold Chain Vaccine Temp Records
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <MapPin className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">Route-wise Dispatch &amp; Logistics</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cluster orders into delivery routes, assign delivery vans/agents, print vehicle gate passes, and track payment collection status.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Delivery Boy Cash Collection Ledger
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Vehicle Trip Manifests (Proof of Delivery)
                </li>
              </ul>
            </div>

            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CreditCard className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-base text-slate-900">PTR / PTS Schemes &amp; Pricing Studio</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Configure complex pharmaceutical trade schemes (e.g. 10+1 free, 5% cash discount, volume tier rebates) with zero manual math.
              </p>
              <ul className="text-xs font-semibold text-slate-700 space-y-1.5 pt-2">
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Price To Retailer (PTR) Controls
                </li>
                <li className="flex items-center gap-2 text-emerald-700">
                  <Check className="w-3.5 h-3.5" /> Manufacturer Inward Reconciliation
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB C: COMBINED WORKSPACE & MULTI-BUSINESS                         */}
        {/* =================================================================== */}
        {activeCategory === 'combined' && (
          <div className="bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-md space-y-6 animate-fadeIn">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
                <ArrowRightLeft className="w-3.5 h-3.5 text-amber-600" />
                <span>Proprietary Dual-Workspace Engine</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                Manage Both Retail Chemist Store &amp; Wholesale Distributorship Under 1 Roof
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Many pharma entrepreneurs operate a retail medical shop near a hospital while also running a wholesale pharma distribution agency. Traditional software forces you to purchase two separate software licenses, open two browser windows, or log in and out repeatedly. PharmaSeven solves this completely.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
              <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-100 space-y-2">
                <span className="text-xs font-bold text-[#008F91] uppercase">Single Owner Account</span>
                <p className="text-sm font-extrabold text-slate-900">USR-000127</p>
                <p className="text-xs text-slate-600">
                  One secure login identity for the business owner with unified biometric / 2FA security.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                <span className="text-xs font-bold text-emerald-700 uppercase">Retail Pharmacy Identity</span>
                <p className="text-sm font-extrabold text-slate-900">PS-RET-000127</p>
                <p className="text-xs text-slate-600">
                  Isolated retail counter, Form 20/21 licenses, patient POS billing, and chemist GST filing.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-2">
                <span className="text-xs font-bold text-blue-700 uppercase">Wholesale Agency Identity</span>
                <p className="text-sm font-extrabold text-slate-900">PS-DIS-000127</p>
                <p className="text-xs text-slate-600">
                  Independent wholesale B2B desk, Form 20B/21B licenses, godowns, routes, and B2B GST ledger.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-400">1-Click Instant Workspace Switcher</p>
                <p className="text-xs text-slate-300">
                  Toggle between Retail and Wholesale dashboards in 0.5s without losing open counter bills.
                </p>
              </div>
              <button
                onClick={() => handleStartTrial('PLAN-COMBINED-ENTERPRISE')}
                className="px-5 py-2.5 bg-[#FF8A00] hover:bg-[#E67C00] text-white font-bold text-xs rounded-xl transition-all shadow-md shrink-0 cursor-pointer"
              >
                Start Combined Free Trial →
              </button>
            </div>
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB D: OFFLINE ARCHITECTURE                                         */}
        {/* =================================================================== */}
        {activeCategory === 'offline' && (
          <div className="bg-white p-8 sm:p-10 rounded-3xl border border-slate-200 shadow-md space-y-6 animate-fadeIn">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold border border-teal-200">
                <WifiOff className="w-3.5 h-3.5 text-[#008F91]" />
                <span>100% Offline-First Resilience</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                Never Stop Billing, Even During Internet or Cloud Outages
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Medical stores cannot afford a single minute of downtime when patients are waiting at the counter. PharmaSeven stores your master drugs, barcodes, and batches inside secure local browser IndexedDB storage.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-teal-100 text-[#008F91] flex items-center justify-center font-bold">1</div>
                <h4 className="font-extrabold text-sm text-slate-900">Local Instant Execution</h4>
                <p className="text-xs text-slate-600">
                  Search medicines, scan barcodes, print receipts, and accept cash/UPI with 0ms network latency.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">2</div>
                <h4 className="font-extrabold text-sm text-slate-900">Offline Queue Ledger</h4>
                <p className="text-xs text-slate-600">
                  Invoices generated while offline are cryptographically signed and stored in a secure local outbound queue.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">3</div>
                <h4 className="font-extrabold text-sm text-slate-900">Automatic Cloud Sync</h4>
                <p className="text-xs text-slate-600">
                  The moment WiFi or 4G/5G restores, pending records sync automatically in the background with zero data collision.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 5. SUBSCRIPTION PRICING PLANS                                         */}
      {/* ===================================================================== */}
      <section id="pricing-section" className="py-16 sm:py-24 bg-white border-y border-slate-200 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          {/* Header & Billing Cycle Toggle */}
          <div className="text-center space-y-4 max-w-3xl mx-auto">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#FF8A00] bg-orange-50 px-3 py-1 rounded-full border border-orange-200">
              Transparent SaaS Pricing
            </span>
            <h2 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight">
              Predictable Plans. Zero Hidden Charges.
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
              Choose the right plan for your business scale. All plans include free updates, CDSCO drug database, and automated cloud backup.
            </p>

            {/* Toggle Annual vs Monthly */}
            <div className="pt-4 flex items-center justify-center gap-3">
              <span className={`text-xs font-bold ${billingCycle === 'monthly' ? 'text-slate-900' : 'text-slate-400'}`}>
                Monthly Billing
              </span>

              <button
                type="button"
                onClick={() => setBillingCycle(billingCycle === 'annual' ? 'monthly' : 'annual')}
                className="w-14 h-8 bg-[#003F46] rounded-full p-1 transition-colors relative cursor-pointer"
              >
                <div
                  className={`w-6 h-6 bg-white rounded-full transition-transform duration-200 shadow-md ${
                    billingCycle === 'annual' ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>

              <div className="flex items-center gap-1.5">
                <span className={`text-xs font-bold ${billingCycle === 'annual' ? 'text-slate-900' : 'text-slate-400'}`}>
                  Annual Billing
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                  Save 20%
                </span>
              </div>
            </div>
          </div>

          {/* Pricing Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
            {subscriptionPlans.map(plan => {
              const displayPrice = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              return (
                <div
                  key={plan.id}
                  className={`rounded-3xl p-6 flex flex-col justify-between transition-all duration-300 relative ${
                    plan.popular
                      ? 'bg-gradient-to-b from-white to-teal-50/50 border-2 border-[#008F91] shadow-xl shadow-teal-950/10 scale-[1.02]'
                      : 'bg-white border border-slate-200 shadow-xs hover:shadow-md'
                  }`}
                >
                  {/* Popular Floating Tag */}
                  {plan.popular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-[#008F91] text-white text-[10px] font-black uppercase tracking-wider rounded-full shadow-md">
                      Most Popular
                    </div>
                  )}

                  <div className="space-y-4">
                    {/* Header */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <h3 className="font-black text-lg text-slate-900">{plan.name}</h3>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${plan.badgeColor}`}>
                          {plan.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                        {plan.tagline}
                      </p>
                    </div>

                    {/* Price Block */}
                    <div className="pt-2 pb-3 border-b border-slate-100">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-black text-slate-900">₹{displayPrice.toLocaleString('en-IN')}</span>
                        <span className="text-xs font-semibold text-slate-500">/ month</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 font-medium">
                        {billingCycle === 'annual'
                          ? `Billed annually at ₹${(displayPrice * 12).toLocaleString('en-IN')}/yr`
                          : 'Billed on a flexible monthly basis'}
                      </p>
                    </div>

                    {/* Hardware & Store Limits Pill */}
                    <div className="space-y-1.5 py-1 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 font-semibold">
                        <Laptop className="w-3.5 h-3.5 text-[#008F91] shrink-0" />
                        <span>{plan.terminals}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-700 font-semibold">
                        <Store className="w-3.5 h-3.5 text-[#FF8A00] shrink-0" />
                        <span>{plan.stores}</span>
                      </div>
                    </div>

                    {/* Feature Checklist */}
                    <div className="space-y-2 pt-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Included Features
                      </p>
                      {plan.features.map((feat, fIdx) => (
                        <div key={fIdx} className="flex items-start gap-2 text-xs font-medium text-slate-700">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-tight">{feat}</span>
                        </div>
                      ))}

                      {plan.notIncluded.length > 0 && (
                        <div className="pt-2 space-y-1.5 opacity-50">
                          {plan.notIncluded.map((notFeat, nfIdx) => (
                            <div key={nfIdx} className="flex items-start gap-2 text-xs font-medium text-slate-500 line-through">
                              <X className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              <span className="leading-tight">{notFeat}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CTA Button */}
                  <div className="pt-6">
                    <button
                      onClick={() => handleStartTrial(plan.id)}
                      className={`w-full py-3 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        plan.popular
                          ? 'bg-[#008F91] hover:bg-[#007A7C] text-white shadow-md'
                          : 'bg-slate-900 hover:bg-black text-white'
                      }`}
                    >
                      <span>Start 14-Day Free Trial</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Enterprise Custom Banner */}
          <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-[#003F46] via-[#005761] to-[#008F91] text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-teal-200 text-xs font-bold border border-white/15">
                <Award className="w-3.5 h-3.5 text-amber-300" />
                <span>Multi-Chain &amp; Hospital Formulations</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black">Need a Custom Enterprise Deployment?</h3>
              <p className="text-xs sm:text-sm text-teal-100/90 max-w-2xl leading-relaxed">
                Operating 10+ hospital wards, multi-city pharmacy chains, or C&amp;F pharmaceutical carrying networks? We provide dedicated cloud instances, custom ERP bridges, and on-premise redundancy.
              </p>
            </div>
            <a
              href="tel:+919822077889"
              className="px-6 py-3.5 bg-white text-[#003F46] hover:bg-teal-50 rounded-2xl font-black text-xs sm:text-sm transition-all shadow-md shrink-0 flex items-center gap-2"
            >
              <Phone className="w-4 h-4 text-[#008F91]" />
              <span>Contact Enterprise Sales</span>
            </a>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. DETAILED FEATURE COMPARISON TABLE                                  */}
      {/* ===================================================================== */}
      <section id="comparison-section" className="py-16 sm:py-20 px-4 sm:px-8 max-w-7xl mx-auto w-full space-y-8">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
            Side-by-Side Comparison
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Compare Features Across All Plans
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-medium">
            Everything you need to know about our subscription tiers in one transparent table.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="py-4 px-6 font-extrabold text-slate-900 w-1/3">Features &amp; Modules</th>
                  <th className="py-4 px-4 font-bold text-slate-700 text-center">Retail Starter</th>
                  <th className="py-4 px-4 font-black text-[#008F91] text-center bg-teal-50/50">Retail Pro ⭐</th>
                  <th className="py-4 px-4 font-bold text-slate-700 text-center">Wholesale B2B</th>
                  <th className="py-4 px-4 font-black text-amber-700 text-center bg-amber-50/50">Combined Plan 👑</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">3-Sec POS Counter Billing</td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">FEFO Automated Expiry Radar</td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">Schedule H, H1 &amp; Narcotic Registers</td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">WhatsApp Direct Digital Invoices</td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">Wholesale B2B (Form 20B / 21B)</td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">Multi-Depot &amp; Warehouse Dispatch</td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">Instant 1-Click Workspace Switcher</td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><X className="w-4 h-4 text-slate-300 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">100% Offline-First (Local Sync)</td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-teal-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                  <td className="py-3 px-4 text-center bg-amber-50/30"><Check className="w-4 h-4 text-emerald-600 mx-auto" /></td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-bold text-slate-900">Terminal Devices Allowed</td>
                  <td className="py-3 px-4 text-center">Up to 2</td>
                  <td className="py-3 px-4 text-center bg-teal-50/30 font-bold text-[#008F91]">Up to 5</td>
                  <td className="py-3 px-4 text-center">Up to 10</td>
                  <td className="py-3 px-4 text-center bg-amber-50/30 font-bold text-amber-700">Up to 15</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. FREQUENTLY ASKED QUESTIONS (FAQS)                                  */}
      {/* ===================================================================== */}
      <section id="faq-section" className="py-16 bg-slate-50 border-t border-slate-200 px-4 sm:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-teal-700 bg-teal-100 px-3 py-1 rounded-full">
              Got Questions?
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-slate-900">Frequently Asked Questions</h2>
            <p className="text-xs sm:text-sm text-slate-600 font-medium">
              Everything you need to know about setup, data security, and licenses.
            </p>
          </div>

          <div className="space-y-3">
            {faqItems.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden transition-all shadow-2xs"
                >
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-extrabold text-sm text-slate-800 hover:text-[#008F91] transition-colors cursor-pointer"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform duration-200 text-slate-400 shrink-0 ${isOpen ? 'rotate-180 text-[#008F91]' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs text-slate-600 leading-relaxed font-medium border-t border-slate-100">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 8. COMPANY & DEVELOPER INFO (CODESSEVEN)                             */}
      {/* ===================================================================== */}
      <section id="company-section" className="py-16 bg-[#002D32] text-white px-4 sm:px-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          {/* Col 1: About */}
          <div className="space-y-3 lg:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-white/10 p-1 flex items-center justify-center border border-teal-400/40">
                <img
                  src="/pharmaseven-icon.png"
                  alt="PharmaSeven Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h4 className="font-black text-sm tracking-wide text-white">CODESSEVEN</h4>
                <p className="text-[9px] text-teal-300 font-bold uppercase">Software Engineering</p>
              </div>
            </div>
            <p className="text-teal-200/80 leading-relaxed">
              PharmaSeven is the flagship healthcare enterprise software engineered by CODESSEVEN Technologies, dedicated to modernizing pharmaceutical supply chains across India.
            </p>
          </div>

          {/* Col 2: Solutions */}
          <div className="space-y-2">
            <h5 className="font-extrabold text-teal-300 uppercase tracking-wider text-[11px]">Solutions</h5>
            <ul className="space-y-1.5 text-teal-100/80">
              <li>Retail Chemist POS</li>
              <li>Wholesale B2B Distribution</li>
              <li>Hospital Multi-Ward Indent</li>
              <li>Generic Medicine Hub</li>
              <li>Schedule H/H1 Regulatory Logs</li>
              <li>Automated GST E-Invoicing</li>
            </ul>
          </div>

          {/* Col 3: Support & Contact */}
          <div className="space-y-2">
            <h5 className="font-extrabold text-teal-300 uppercase tracking-wider text-[11px]">Support &amp; Sales</h5>
            <div className="space-y-2 text-teal-100/90">
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <a href="tel:+919822077889" className="hover:underline">+91 98220 77889</a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <a href="tel:+919820010001" className="hover:underline">+91 98200 10001</a>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <a href="mailto:support@codesseven.com" className="hover:underline">support@codesseven.com</a>
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                <span>Pune IT Tech Zone, Hadapsar, Pune, Maharashtra 411028</span>
              </p>
            </div>
          </div>

          {/* Col 4: Operating Hours */}
          <div className="space-y-2">
            <h5 className="font-extrabold text-teal-300 uppercase tracking-wider text-[11px]">Operations &amp; SLAs</h5>
            <div className="p-3 bg-white/5 rounded-xl border border-white/10 space-y-1 text-teal-200/90 text-[11px]">
              <p><strong>Customer Support:</strong> Mon - Sat: 9:00 AM – 8:00 PM</p>
              <p><strong>Emergency Billing Hotline:</strong> 24/7 Active</p>
              <p><strong>Data Backup:</strong> Automatic Daily Cloud Snapshot</p>
            </div>
            <button
              onClick={handleSignIn}
              className="w-full mt-2 py-2.5 bg-[#008F91] hover:bg-[#007A7C] text-white font-bold rounded-xl transition-all shadow-xs text-xs cursor-pointer"
            >
              Client Login Portal →
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-8 mt-8 border-t border-teal-500/20 flex flex-col sm:flex-row items-center justify-between text-[11px] text-teal-300/60 gap-4">
          <p>© 2026 CODESSEVEN Technologies. All rights reserved. CDSCO / FDA Compliant Pharmaceutical ERP.</p>
          <div className="flex items-center gap-4">
            <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="hover:text-white cursor-pointer">
              Back to Top ↑
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

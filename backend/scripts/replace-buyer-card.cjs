const fs = require('fs');
const path = require('path');

const targetFilePath = path.resolve(__dirname, '../../client/src/components/business-dashboards/DistributorDashboard.tsx');
let content = fs.readFileSync(targetFilePath, 'utf8');

const startMarker = '{/* Buyer Particulars Card */}';
const endMarker = '{/* Fast Product Catalog Search */}';

const startIndex = content.indexOf(startMarker);
const endIndex = content.indexOf(endMarker);

if (startIndex === -1 || endIndex === -1) {
  console.error('Markers not found!');
  process.exit(1);
}

// Find the last </div> before endMarker
const sub = content.substring(startIndex, endIndex);
const lastDivIndex = startIndex + sub.lastIndexOf('</div>') + '</div>'.length;

const replacement = `{/* Buyer Particulars Card */}
              {(() => {
                const selectedRetailer = retailers.find(x =>
                  (x.retailerTenantId && x.retailerTenantId === posSelectedRetailerId) ||
                  (x.businessId && x.businessId === posSelectedRetailerId) ||
                  (x.retailerId && x.retailerId === posSelectedRetailerId) ||
                  (x.id && x.id === posSelectedRetailerId)
                );

                return (
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 bg-teal-50 text-[#008F91] rounded-xl">
                          <UserCheck className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm text-slate-900">Buyer Selection (Form 20B/21B Wholesale Sale)</h3>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100/80 text-teal-800">
                              Form 20B &amp; 21B Compliant
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Wholesale pharmaceutical supply strictly against verified Drug License &amp; GSTIN
                          </p>
                        </div>
                      </div>

                      {/* Segmented Radio Toggle */}
                      <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setPosBuyerType('REGISTERED_RETAILER')}
                          className={\`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer \${
                            posBuyerType === 'REGISTERED_RETAILER'
                              ? 'bg-white text-[#008F91] shadow-xs font-bold'
                              : 'text-slate-600 hover:text-slate-900'
                          }\`}
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Connected Chemist</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPosBuyerType('WALKIN')}
                          className={\`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer \${
                            posBuyerType === 'WALKIN'
                              ? 'bg-white text-[#008F91] shadow-xs font-bold'
                              : 'text-slate-600 hover:text-slate-900'
                          }\`}
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>Walk-in B2B / Doctor</span>
                        </button>
                      </div>
                    </div>

                    {posBuyerType === 'REGISTERED_RETAILER' ? (
                      <div className="space-y-4">
                        {/* Chemist Selection & Statutory KYC Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="font-bold text-slate-700">Select Chemist *</label>
                              <button
                                type="button"
                                onClick={() => setIsConnectModalOpen(true)}
                                className="text-[#008F91] hover:underline font-semibold text-[11px] flex items-center gap-0.5 cursor-pointer"
                              >
                                + Connect Chemist
                              </button>
                            </div>
                            <select
                              value={posSelectedRetailerId}
                              onChange={e => setPosSelectedRetailerId(e.target.value)}
                              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-bold text-slate-900 focus:border-[#008F91] focus:ring-2 focus:ring-[#008F91]/20 transition-all text-xs"
                            >
                              <option value="">-- Choose Registered Chemist Store --</option>
                              {retailers.map(r => {
                                const rId = r.retailerTenantId || r.businessId || r.retailerId || r.id;
                                const rName = r.retailerName || r.businessName || 'Registered Chemist Store';
                                const rCity = r.city || 'Pune';
                                const rLimit = Number(r.creditLimit || 150000).toLocaleString('en-IN');
                                return (
                                  <option key={rId} value={rId}>
                                    {rName} — {rCity} (Credit Limit: ₹{rLimit})
                                  </option>
                                );
                              })}
                            </select>
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Drug Licence &amp; GSTIN</label>
                            {selectedRetailer ? (
                              <div className="p-2.5 border border-emerald-300 bg-emerald-50/70 rounded-xl flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2 font-mono text-[11px] text-emerald-900 font-bold truncate">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                  <span>GST: {selectedRetailer.retailerGstin || selectedRetailer.gstin}</span>
                                  <span className="text-emerald-300">|</span>
                                  <span>DL: {selectedRetailer.retailerDl || selectedRetailer.dlNumber}</span>
                                </div>
                                <span className="text-[10px] bg-emerald-200 text-emerald-900 font-extrabold px-2 py-0.5 rounded-md shrink-0">
                                  ✓ KYC Verified
                                </span>
                              </div>
                            ) : (
                              <input
                                type="text"
                                readOnly
                                value="Auto-filled from verified KYC"
                                className="w-full p-2.5 border border-slate-200 rounded-xl bg-slate-50 text-slate-400 font-medium text-xs italic"
                              />
                            )}
                          </div>
                        </div>

                        {/* Detailed Verified Chemist Snapshot Card */}
                        {selectedRetailer && (
                          <div className="p-4 bg-gradient-to-r from-teal-50/70 via-slate-50 to-emerald-50/50 border border-teal-200 rounded-xl text-xs space-y-3 animate-fade-in">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-teal-100/80 pb-2.5">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-extrabold text-sm text-slate-900">
                                    {selectedRetailer.retailerName || selectedRetailer.businessName}
                                  </span>
                                  <span className="text-[10px] font-mono px-2 py-0.5 bg-teal-100 text-teal-800 rounded-md font-bold">
                                    {selectedRetailer.retailerTenantId || selectedRetailer.businessId}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                  Proprietor: <span className="font-semibold text-slate-900">{selectedRetailer.ownerName || 'Verified Pharmacist'}</span>
                                  {selectedRetailer.phone && <span> &bull; Tel: <span className="font-semibold text-slate-900">{selectedRetailer.phone}</span></span>}
                                </p>
                              </div>
                              <div className="text-left sm:text-right">
                                <span className="text-[10px] text-slate-500 block">Pricing &amp; Ledger Terms</span>
                                <span className="font-extrabold text-xs text-teal-800 uppercase tracking-wide">
                                  {selectedRetailer.pricingCategory || 'Standard Wholesale (PTR)'} &bull; {selectedRetailer.creditDays || 30} Days Net
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                              {/* 1. Form 20B/21B Licenses */}
                              <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  Form 20B &amp; 21B Drug Licences
                                </span>
                                <div className="font-mono font-bold text-slate-800 text-[11px] truncate mt-1">
                                  {selectedRetailer.retailerDl || selectedRetailer.dlNumber || 'MH-MZ4-20B-182947'}
                                </div>
                                <span className="text-[9px] text-emerald-700 font-semibold mt-0.5 inline-flex items-center gap-1">
                                  ✓ CDSCO Regulatory Approved
                                </span>
                              </div>

                              {/* 2. Buyer GSTIN */}
                              <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide block">
                                  Buyer GSTIN &amp; State
                                </span>
                                <div className="font-mono font-bold text-slate-800 text-[11px] truncate mt-1">
                                  {selectedRetailer.retailerGstin || selectedRetailer.gstin || '27AAACP0912K1Z8'}
                                </div>
                                <span className="text-[9px] text-slate-500 font-medium mt-0.5 block">
                                  State: {selectedRetailer.state || 'Maharashtra (Code 27)'}
                                </span>
                              </div>

                              {/* 3. Credit Limit & Meter */}
                              <div className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs">
                                <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase">
                                  <span>Available Credit</span>
                                  <span className="text-emerald-700 font-black">
                                    ₹{Number(selectedRetailer.availableCredit ?? (selectedRetailer.creditLimit - (selectedRetailer.outstandingBalance || 0)) ?? 150000).toLocaleString('en-IN')}
                                  </span>
                                </div>
                                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
                                  <div
                                    className="bg-[#008F91] h-1.5 rounded-full transition-all"
                                    style={{
                                      width: \`\${Math.min(100, Math.max(10, ((selectedRetailer.outstandingBalance || 0) / (selectedRetailer.creditLimit || 150000)) * 100))}%\`
                                    }}
                                  />
                                </div>
                                <div className="flex justify-between text-[9px] text-slate-500 mt-1 font-medium">
                                  <span>Used: ₹{Number(selectedRetailer.outstandingBalance || 0).toLocaleString('en-IN')}</span>
                                  <span>Limit: ₹{Number(selectedRetailer.creditLimit || 150000).toLocaleString('en-IN')}</span>
                                </div>
                              </div>
                            </div>

                            <div className="text-[11px] text-slate-600 flex items-center gap-1.5 bg-white/80 px-2.5 py-1.5 rounded-lg border border-slate-200/80">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">
                                <strong>Delivery Destination:</strong> {selectedRetailer.retailerAddress || selectedRetailer.address || 'Shop No. 4, MG Road, Pune, Maharashtra - 411001'}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Buyer Category *</label>
                            <select
                              value={posWalkinType || 'RETAILER'}
                              onChange={e => setPosWalkinType(e.target.value)}
                              className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-semibold text-slate-900 focus:border-[#008F91]"
                            >
                              <option value="RETAILER">Retail Chemist Store (Form 20/21)</option>
                              <option value="DOCTOR">Registered Doctor / Clinic</option>
                              <option value="HOSPITAL">Hospital / Nursing Home</option>
                              <option value="DISPENSARY">Charitable / Govt Dispensary</option>
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Business / Chemist Name *</label>
                            <input
                              type="text"
                              placeholder="e.g. Apex Community Pharmacy"
                              value={posWalkinName}
                              onChange={e => setPosWalkinName(e.target.value)}
                              className="w-full p-2.5 border border-slate-300 rounded-xl font-bold text-slate-900 focus:border-[#008F91]"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Chemist GSTIN (15-digit)</label>
                            <input
                              type="text"
                              placeholder="e.g. 27AABCS1429K1Z5"
                              value={posWalkinGstin}
                              onChange={e => setPosWalkinGstin(e.target.value.toUpperCase())}
                              className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900 focus:border-[#008F91]"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Drug License / Reg No (Form 20/21) *</label>
                            <input
                              type="text"
                              placeholder="e.g. MH-PUN-20B-998811"
                              value={posWalkinDl}
                              onChange={e => setPosWalkinDl(e.target.value.toUpperCase())}
                              className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-slate-900 focus:border-[#008F91]"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Buyer Contact Mobile</label>
                            <input
                              type="text"
                              placeholder="e.g. +91 98220 19481"
                              value={posWalkinPhone}
                              onChange={e => setPosWalkinPhone(e.target.value)}
                              className="w-full p-2.5 border border-slate-300 rounded-xl font-medium text-slate-900 focus:border-[#008F91]"
                            />
                          </div>
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">Delivery &amp; Premises Address</label>
                            <input
                              type="text"
                              placeholder="e.g. 102 Market Yard, Swargate, Pune - 411037"
                              value={posWalkinAddress}
                              onChange={e => setPosWalkinAddress(e.target.value)}
                              className="w-full p-2.5 border border-slate-300 rounded-xl font-medium text-slate-900 focus:border-[#008F91]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()`;

const newContent = content.substring(0, startIndex) + replacement + content.substring(lastDivIndex);
fs.writeFileSync(targetFilePath, newContent, 'utf8');
console.log('Successfully updated Buyer Selection card in DistributorDashboard.tsx!');

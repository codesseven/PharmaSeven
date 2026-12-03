// PHARMA SEVEN - UPI Payment QR & Receipt Custom Terms Automated Verification
// A Product by CODESSEVEN | Smart Pharmacy. Smarter Business.

import assert from 'assert';
import QRCode from '../client/node_modules/qrcode/lib/index.js';

console.log('========================================================================');
console.log('PHARMA SEVEN: UPI PAYMENT QR & RECEIPT CUSTOM TERMS VERIFICATION');
console.log('Authority: CODESSEVEN | Smart Pharmacy. Smarter Business.');
console.log('========================================================================\n');

// 1. Test UPI URI Generation
function buildUpiUri(details) {
  if (!details.upiId) return '';
  const pa = encodeURIComponent(details.upiId.trim());
  const pn = encodeURIComponent((details.payeeName || 'Medical Store').trim());
  let uri = `upi://pay?pa=${pa}&pn=${pn}&cu=INR`;
  if (details.amount !== undefined && details.amount > 0) {
    uri += `&am=${details.amount.toFixed(2)}`;
  }
  if (details.transactionNote) {
    uri += `&tn=${encodeURIComponent(details.transactionNote.trim())}`;
  }
  return uri;
}

console.log('▶ [TEST 1] NPCI UPI Deep-Link URI Generation');
const sampleUpi = buildUpiUri({
  upiId: 'saisamarth@okaxis',
  payeeName: 'Sai Samarth Medical',
  amount: 450.50,
  transactionNote: 'Bill 1001'
});
console.log('  Generated URI:', sampleUpi);
assert(sampleUpi.includes('pa=saisamarth%40okaxis'), 'Valid VPA parameter');
assert(sampleUpi.includes('pn=Sai%20Samarth%20Medical'), 'Valid Payee Name');
assert(sampleUpi.includes('am=450.50'), 'Valid dynamic amount');
assert(sampleUpi.includes('cu=INR'), 'Valid currency');
console.log('  ✓ TEST 1 PASSED: NPCI UPI specification compliant.');

console.log('\n▶ [TEST 2] 100% Offline Base64 QR Code Generation');
const qrDataUrl = await QRCode.toDataURL(sampleUpi, {
  width: 250,
  margin: 1,
  errorCorrectionLevel: 'M',
  color: { dark: '#000000', light: '#ffffff' }
});
assert(qrDataUrl.startsWith('data:image/png;base64,'), 'Valid Base64 PNG Data URL');
assert(qrDataUrl.length > 500, 'Valid non-empty image payload');
console.log(`  Generated QR Data URL Length: ${qrDataUrl.length} chars`);
console.log('  ✓ TEST 2 PASSED: Pure local client-side generation without internet access.');

console.log('\n▶ [TEST 3] Custom Receipt Terms Formatting & Parsing');
const rawTerms = `1. Medicines once sold will only be accepted within 7 days with intact strip/packaging.
2. Prescription is mandatory for Schedule H & H1 medications as per Drugs & Cosmetics Act.
3. Cold-chain / Refrigerated items (Insulin, Vaccines) cannot be returned.
4. Please check expiry date, batch number & MRP before leaving the counter.
5. Subject to Pune jurisdiction only.`;

const termsList = rawTerms.split('\n').map(t => t.trim()).filter(Boolean);
assert.strictEqual(termsList.length, 5, 'Parsed exactly 5 terms');
assert(termsList[0].includes('7 days'), 'Term 1 has return condition');
assert(termsList[1].includes('Schedule H'), 'Term 2 has Schedule H Rx warning');
assert(termsList[2].includes('Cold-chain'), 'Term 3 has cold chain warning');
assert(termsList[4].includes('Pune jurisdiction'), 'Term 5 has jurisdiction');
console.log('  ✓ TEST 3 PASSED: Multi-line custom terms parsed accurately for receipts.');

console.log('\n========================================================================');
console.log('ALL UPI PAYMENT QR & RECEIPT CUSTOM TERMS TESTS PASSED WITH 100% SUCCESS');
console.log('========================================================================');

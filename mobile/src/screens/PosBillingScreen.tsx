import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator
} from 'react-native';
import { cloudFetch } from '../services/cloudApi';

const inr = (v: number) => `₹${v.toFixed(2)}`;

export const PosBillingScreen: React.FC = () => {
  const [query, setQuery] = useState('');
  const [medicines, setMedicines] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [customerName, setCustomerName] = useState('Walk-in Patient');
  const [doctorName, setDoctorName] = useState('');
  const [doctorRegNo, setDoctorRegNo] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'UPI' | 'Card'>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [lastBill, setLastBill] = useState<any>(null);

  const search = async (q = '') => {
    try {
      const data = await cloudFetch<any[]>(`/pos/search?q=${encodeURIComponent(q)}`);
      setMedicines(Array.isArray(data) ? data : []);
    } catch {
      // cloud disconnection handler activates cleanly
    }
  };

  useEffect(() => {
    const t = setTimeout(() => search(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const addToCart = (med: any) => {
    const batch = (med.batches || []).find((b: any) => b.quantity > 0) || med.batches?.[0];
    if (!batch || batch.quantity <= 0) {
      Alert.alert('Out of Stock', `${med.name} currently has zero available stock on Cloud.`);
      return;
    }
    const existing = cart.find((c) => c.medicineId === med.id && c.batchNumber === batch.batchNumber);
    if (existing) {
      setCart((prev) =>
        prev.map((c) =>
          c.medicineId === med.id && c.batchNumber === batch.batchNumber
            ? { ...c, quantity: Math.min(batch.quantity, c.quantity + 1) }
            : c
        )
      );
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        medicineId: med.id,
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        name: med.name,
        hsnCode: med.hsnCode || '30049099',
        prescriptionCategory: med.prescriptionCategory || 'OTC',
        rate: Number(med.sellingPrice || batch.mrp || 0),
        mrp: Number(batch.mrp || med.mrp || 0),
        gstRate: Number(med.gstRate || 12),
        quantity: 1
      }
    ]);
  };

  const taxableTotal = cart.reduce((s, c) => s + c.rate * c.quantity, 0);
  const taxTotal = cart.reduce((s, c) => s + c.rate * c.quantity * (c.gstRate / 100), 0);
  const grandTotal = Math.round((taxableTotal + taxTotal) * 100) / 100;

  const hasSchedule = cart.some(
    (c) => c.prescriptionCategory === 'Schedule H' || c.prescriptionCategory === 'Schedule H1'
  );

  const completeSale = async () => {
    if (cart.length === 0) return;
    if (hasSchedule && (!doctorName.trim() || !doctorRegNo.trim())) {
      Alert.alert(
        'Schedule H/H1 Mandate',
        'Doctor Name and Medical Registration Number are required for Schedule H/H1 medicines.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const halfTax = Math.round((taxTotal / 2) * 100) / 100;
      const res = await cloudFetch<any>('/pos/checkout', {
        method: 'POST',
        body: {
          customerName: customerName.trim() || 'Walk-in Patient',
          doctorName: doctorName.trim() || undefined,
          doctorRegNo: doctorRegNo.trim() || undefined,
          paymentMethod,
          subTotal: Math.round(taxableTotal * 100) / 100,
          discountTotal: 0,
          taxableAmount: Math.round(taxableTotal * 100) / 100,
          cgst: halfTax,
          sgst: halfTax,
          igst: 0,
          grandTotal,
          items: cart.map((c) => ({
            ...c,
            qty: c.quantity
          }))
        }
      });

      setLastBill(res.invoice);
      setCart([]);
      Alert.alert('Cloud Sale Completed', `Invoice #${res.invoice?.invoiceNumber} synced to PHARMA SEVEN Cloud.`);
      search(query);
    } catch (e: any) {
      Alert.alert('Checkout Failed', e?.message || 'Unable to complete Cloud POS sale.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search medicine name, generic or barcode (Cloud Live)..."
        style={styles.search}
      />

      {lastBill && (
        <View style={styles.receiptBanner}>
          <Text style={styles.receiptTitle}>Last Bill: {lastBill.invoiceNumber}</Text>
          <Text style={styles.receiptSub}>
            {lastBill.customerName || 'Walk-in'} • {inr(Number(lastBill.grandTotal || 0))} ({lastBill.paymentMethod})
          </Text>
        </View>
      )}

      {/* CATALOG */}
      <Text style={styles.sectionTitle}>Cloud Medicines ({medicines.length})</Text>
      {medicines.slice(0, 10).map((m) => (
        <TouchableOpacity key={m.id} onPress={() => addToCart(m)} style={styles.medRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.medName}>{m.name}</Text>
            <Text style={styles.medMeta}>
              {m.genericName || m.category} • Stock: {m.currentStock} • GST {m.gstRate}%
            </Text>
          </View>
          <View style={styles.addChip}>
            <Text style={styles.addChipText}>+ {inr(Number(m.sellingPrice || m.mrp || 0))}</Text>
          </View>
        </TouchableOpacity>
      ))}

      {/* CART & CHECKOUT */}
      {cart.length > 0 && (
        <View style={styles.cartCard}>
          <Text style={styles.sectionTitle}>Active Bill Cart ({cart.length})</Text>
          {cart.map((c, idx) => (
            <View key={`${c.medicineId}-${idx}`} style={styles.cartRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.medName}>{c.name}</Text>
                <Text style={styles.medMeta}>Batch {c.batchNumber} • {c.quantity} × {inr(c.rate)}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                style={styles.remBtn}
              >
                <Text style={styles.remText}>Remove</Text>
              </TouchableOpacity>
            </View>
          ))}

          <TextInput
            value={customerName}
            onChangeText={setCustomerName}
            placeholder="Customer / Patient Name"
            style={styles.field}
          />
          {hasSchedule && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={doctorName}
                onChangeText={setDoctorName}
                placeholder="Dr. Name *"
                style={[styles.field, { flex: 1 }]}
              />
              <TextInput
                value={doctorRegNo}
                onChangeText={setDoctorRegNo}
                placeholder="Reg No *"
                style={[styles.field, { flex: 1 }]}
              />
            </View>
          )}

          <View style={styles.payRow}>
            {(['CASH', 'UPI', 'Card'] as const).map((m) => (
              <TouchableOpacity
                key={m}
                onPress={() => setPaymentMethod(m)}
                style={[styles.payChip, paymentMethod === m && styles.payChipActive]}
              >
                <Text style={[styles.payText, paymentMethod === m && { color: '#fff' }]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            onPress={completeSale}
            disabled={submitting}
            style={styles.checkoutBtn}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.checkoutText}>Complete Cloud Sale • {inr(grandTotal)}</Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5FAFA' },
  content: { padding: 14, paddingBottom: 40 },
  search: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: 12
  },
  receiptBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12
  },
  receiptTitle: { fontSize: 13, fontWeight: '800', color: '#065F46' },
  receiptSub: { fontSize: 12, color: '#047857', marginTop: 2 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#003F46', marginBottom: 8 },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8
  },
  medName: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  medMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  addChip: { backgroundColor: '#F0FDFA', borderWidth: 1, borderColor: '#5EEAD4', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  addChipText: { color: '#008F91', fontWeight: '800', fontSize: 12 },
  cartCard: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 14, borderWidth: 1, borderColor: '#CBD5E1', marginTop: 10 },
  cartRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  remBtn: { paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#FEE2E2', borderRadius: 8 },
  remText: { color: '#B91C1C', fontSize: 11, fontWeight: '700' },
  field: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#F8FAFC',
    marginTop: 10
  },
  payRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  payChip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', alignItems: 'center' },
  payChipActive: { backgroundColor: '#003F46', borderColor: '#003F46' },
  payText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  checkoutBtn: { backgroundColor: '#008F91', paddingVertical: 14, borderRadius: 14, alignItems: 'center', marginTop: 14 },
  checkoutText: { color: '#FFFFFF', fontWeight: '900', fontSize: 14 }
});

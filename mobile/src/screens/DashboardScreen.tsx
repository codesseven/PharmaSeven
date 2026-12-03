import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { cloudFetch, MobileSession } from '../services/cloudApi';

const inr = (v: any) => `₹${(Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const DashboardScreen: React.FC<{
  session: MobileSession;
  onGoPos: () => void;
}> = ({ session, onGoPos }) => {
  const [dash, setDash] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [d, inv] = await Promise.all([
        cloudFetch('/accounts/dashboard'),
        cloudFetch('/invoices')
      ]);
      setDash(d);
      setInvoices(Array.isArray(inv) ? inv.slice(0, 8) : []);
    } catch {
      // Cloud lost listener will handle lock cleanly
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const k = dash?.kpis || {};

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#008F91" />}
    >
      <View style={styles.heroCard}>
        <Text style={styles.heroBadge}>{session.businessType.replace(/_/g, ' ')} • LIVE CLOUD</Text>
        <Text style={styles.heroName}>{session.businessName}</Text>
        <Text style={styles.heroSub}>Operator: {session.user.name} ({session.user.role})</Text>
        <TouchableOpacity onPress={onGoPos} style={styles.posCta}>
          <Text style={styles.posCtaText}>+ Open Cloud POS Billing</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {[
          { label: 'Total Sales', value: inr(k.totalSales), tone: '#003F46' },
          { label: 'Net Profit', value: inr(k.netProfit), tone: (k.netProfit || 0) >= 0 ? '#047857' : '#DC2626' },
          { label: 'Cash + Bank', value: inr((k.cashInHand || 0) + (k.bankBalance || 0)), tone: '#008F91' },
          { label: 'Net GST Payable', value: inr(k.netGstLiability), tone: '#0F172A' },
          { label: 'Receivables', value: inr(k.receivables), tone: '#4338CA' },
          { label: 'Payables', value: inr(k.payables), tone: '#B45309' }
        ].map((card) => (
          <View key={card.label} style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>{card.label}</Text>
            <Text style={[styles.kpiValue, { color: card.tone }]}>{card.value}</Text>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Cloud Invoices ({invoices.length})</Text>
        {invoices.map((inv) => (
          <View key={inv.id} style={styles.rowCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.invNo}>{inv.invoiceNumber}</Text>
              <Text style={styles.invMeta}>
                {inv.customerName || 'Walk-in'} • {new Date(inv.date).toLocaleDateString('en-IN')}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.invAmt}>{inr(inv.grandTotal)}</Text>
              <Text style={styles.invMode}>{inv.paymentMethod}</Text>
            </View>
          </View>
        ))}
        {invoices.length === 0 && <Text style={styles.empty}>No invoices recorded yet.</Text>}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5FAFA' },
  content: { padding: 14, paddingBottom: 32 },
  heroCard: {
    backgroundColor: '#003F46',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14
  },
  heroBadge: { color: '#5EEAD4', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  heroName: { color: '#FFFFFF', fontSize: 19, fontWeight: '900', marginTop: 4 },
  heroSub: { color: '#CCFBF1', fontSize: 12, marginTop: 2 },
  posCta: {
    marginTop: 14,
    backgroundColor: '#008F91',
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: 'center'
  },
  posCtaText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 14 },
  kpiCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  kpiValue: { fontSize: 16, fontWeight: '900', marginTop: 4 },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0'
  },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#003F46', marginBottom: 10 },
  rowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9'
  },
  invNo: { fontSize: 13, fontWeight: '800', color: '#003F46' },
  invMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  invAmt: { fontSize: 13, fontWeight: '800', color: '#047857' },
  invMode: { fontSize: 10, fontWeight: '700', color: '#64748B', marginTop: 2 },
  empty: { textAlign: 'center', paddingVertical: 16, fontSize: 12, color: '#94A3B8' }
});

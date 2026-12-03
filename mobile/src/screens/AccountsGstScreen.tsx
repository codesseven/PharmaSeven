import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { cloudFetch } from '../services/cloudApi';

const inr = (v: any) => `₹${(Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const AccountsGstScreen: React.FC = () => {
  const [reports, setReports] = useState<any>(null);
  const [gst, setGst] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [rep, g] = await Promise.all([
        cloudFetch('/accounts/financial-reports'),
        cloudFetch('/accounts/gst-dashboard')
      ]);
      setReports(rep);
      setGst(g);
    } catch {
      // handled cleanly by cloud guard
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const tb = reports?.trialBalance;
  const pnl = reports?.profitAndLoss;
  const g3 = gst?.gstr3bSummary;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#008F91" />}
    >
      <View style={styles.card}>
        <View style={styles.rowHeader}>
          <Text style={styles.title}>Trial Balance ({reports?.financialYear || 'FY 2026-27'})</Text>
          <View style={[styles.badge, tb?.isBalanced ? styles.badgeOk : styles.badgeBad]}>
            <Text style={tb?.isBalanced ? styles.badgeOkText : styles.badgeBadText}>
              {tb?.isBalanced ? 'BALANCED Dr = Cr' : 'CHECK'}
            </Text>
          </View>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Total Debit</Text>
          <Text style={styles.statVal}>{inr(tb?.totalDebit)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Total Credit</Text>
          <Text style={styles.statVal}>{inr(tb?.totalCredit)}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Profit &amp; Loss Summary</Text>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Net Revenue</Text>
          <Text style={styles.statVal}>{inr(pnl?.netRevenue)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Gross Profit</Text>
          <Text style={styles.statVal}>{inr(pnl?.grossProfit)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Net Profit / (Loss)</Text>
          <Text style={[styles.statVal, { color: (pnl?.netProfit || 0) >= 0 ? '#047857' : '#DC2626' }]}>
            {inr(pnl?.netProfit)}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>GSTR-3B Summary &amp; Net GST Liability</Text>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Outward Tax Liability</Text>
          <Text style={styles.statVal}>{inr(g3?.outwardTotalTax)}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Eligible Input Tax Credit (ITC)</Text>
          <Text style={[styles.statVal, { color: '#047857' }]}>-{inr(g3?.totalEligibleItc)}</Text>
        </View>
        <View style={[styles.statRow, { borderBottomWidth: 0 }]}>
          <Text style={[styles.statLabel, { fontWeight: '900', color: '#003F46' }]}>Net Cash Tax Payable</Text>
          <Text style={[styles.statVal, { fontWeight: '900', color: '#003F46' }]}>{inr(g3?.netTaxPayable)}</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5FAFA' },
  content: { padding: 14, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12
  },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  title: { fontSize: 14, fontWeight: '800', color: '#003F46', marginBottom: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99 },
  badgeOk: { backgroundColor: '#ECFDF5' },
  badgeBad: { backgroundColor: '#FEF2F2' },
  badgeOkText: { color: '#047857', fontSize: 10, fontWeight: '800' },
  badgeBadText: { color: '#DC2626', fontSize: 10, fontWeight: '800' },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9'
  },
  statLabel: { fontSize: 12, color: '#475569', fontWeight: '600' },
  statVal: { fontSize: 13, fontWeight: '800', color: '#0F172A' }
});

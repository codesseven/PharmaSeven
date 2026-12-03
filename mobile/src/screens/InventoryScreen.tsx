import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TextInput,
  RefreshControl,
  StyleSheet
} from 'react-native';
import { cloudFetch } from '../services/cloudApi';

export const InventoryScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await cloudFetch<any[]>('/medicines');
      setItems(Array.isArray(data) ? data : []);
    } catch {
      // handled by cloud monitor
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = items.filter((m) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (m.name && m.name.toLowerCase().includes(q)) ||
      (m.genericName && m.genericName.toLowerCase().includes(q)) ||
      (m.hsnCode && m.hsnCode.includes(q))
    );
  });

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor="#008F91" />}
    >
      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Filter cloud inventory by name or HSN..."
        style={styles.search}
      />

      {filtered.map((m) => {
        const stock = Number(m.totalStock ?? m.currentStock ?? 0);
        const low = stock <= (m.minStockLevel || 10);
        return (
          <View key={m.id} style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{m.name}</Text>
              <Text style={styles.meta}>
                {m.genericName || m.category} • HSN: {m.hsnCode || '3004'} • GST {m.gstRate}%
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[styles.stock, low && { color: '#DC2626' }]}>{stock} units</Text>
              <Text style={styles.price}>MRP ₹{Number(m.mrp || 0).toFixed(2)}</Text>
            </View>
          </View>
        );
      })}
      {filtered.length === 0 && <Text style={styles.empty}>No inventory items found.</Text>}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5FAFA' },
  content: { padding: 14, paddingBottom: 32 },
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
  card: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8
  },
  name: { fontSize: 13, fontWeight: '800', color: '#003F46' },
  meta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  stock: { fontSize: 13, fontWeight: '900', color: '#047857' },
  price: { fontSize: 11, color: '#475569', marginTop: 2 },
  empty: { textAlign: 'center', padding: 24, fontSize: 12, color: '#94A3B8' }
});

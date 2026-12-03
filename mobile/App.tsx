// PHARMA SEVEN - Official iOS & Android Cloud-Only Mobile ERP Application
// A Product by CODESSEVEN | Enforces strict Cloud dependency (Zero offline mode)

import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  AppState,
  ActivityIndicator
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  checkCloudConnectivity,
  clearSession,
  getCloudUrl,
  loadSession,
  MobileSession,
  setCloudUrl,
  setOnCloudDisconnected
} from './src/services/cloudApi';
import { ConnectivityLockScreen } from './src/screens/ConnectivityLockScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { PosBillingScreen } from './src/screens/PosBillingScreen';
import { InventoryScreen } from './src/screens/InventoryScreen';
import { AccountsGstScreen } from './src/screens/AccountsGstScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

type MobileTab = 'dashboard' | 'pos' | 'inventory' | 'accounts' | 'settings';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [isOnline, setIsOnline] = useState(false);
  const [cloudError, setCloudError] = useState<string | undefined>();
  const [cloudUrl, setCloudUrlState] = useState('http://127.0.0.1:5000');
  const [session, setSession] = useState<MobileSession | null>(null);
  const [tab, setTab] = useState<MobileTab>('dashboard');

  const verifyCloud = useCallback(async (overrideUrl?: string) => {
    if (overrideUrl) {
      const saved = await setCloudUrl(overrideUrl);
      setCloudUrlState(saved);
    } else {
      setCloudUrlState(await getCloudUrl());
    }
    const res = await checkCloudConnectivity();
    setIsOnline(res.online);
    setCloudError(res.error);
  }, []);

  useEffect(() => {
    setOnCloudDisconnected(() => {
      setIsOnline(false);
      setCloudError('Cloud connection lost. Reconnect internet to continue mobile ERP.');
    });

    (async () => {
      await verifyCloud();
      const savedSess = await loadSession();
      setSession(savedSess);
      setBooting(false);
    })();

    const heartbeat = setInterval(() => {
      verifyCloud();
    }, 15000);

    const appSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        verifyCloud();
      }
    });

    return () => {
      setOnCloudDisconnected(null);
      clearInterval(heartbeat);
      appSub.remove();
    };
  }, [verifyCloud]);

  if (booting) {
    return (
      <SafeAreaProvider>
        <View style={styles.bootWrap}>
          <ActivityIndicator size="large" color="#16B8B0" />
          <Text style={styles.bootText}>Connecting to PHARMA SEVEN Cloud...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  // MANDATORY RULE #7: iOS & Android must remain 100% Cloud-Dependent
  if (!isOnline) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <ConnectivityLockScreen
          cloudUrl={cloudUrl}
          errorMessage={cloudError}
          onRetry={verifyCloud}
        />
      </SafeAreaProvider>
    );
  }

  if (!session) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <LoginScreen
          cloudUrl={cloudUrl}
          onCloudUrlChanged={setCloudUrlState}
          onLoggedIn={(s) => setSession(s)}
        />
      </SafeAreaProvider>
    );
  }

  const tabs: { id: MobileTab; label: string; icon: any }[] = [
    { id: 'dashboard', label: 'Home', icon: 'grid-outline' },
    { id: 'pos', label: 'POS', icon: 'receipt-outline' },
    { id: 'inventory', label: 'Stock', icon: 'cube-outline' },
    { id: 'accounts', label: 'GST/Acc', icon: 'calculator-outline' },
    { id: 'settings', label: 'Settings', icon: 'settings-outline' }
  ];

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.shell} edges={['top', 'left', 'right']}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.topTitle}>PHARMA SEVEN iOS</Text>
            <Text style={styles.topSub} numberOfLines={1}>{session.businessName}</Text>
          </View>
          <View style={styles.cloudPill}>
            <View style={styles.greenDot} />
            <Text style={styles.cloudPillText}>Cloud Live</Text>
          </View>
        </View>

        <View style={{ flex: 1 }}>
          {tab === 'dashboard' && <DashboardScreen session={session} onGoPos={() => setTab('pos')} />}
          {tab === 'pos' && <PosBillingScreen />}
          {tab === 'inventory' && <InventoryScreen />}
          {tab === 'accounts' && <AccountsGstScreen />}
          {tab === 'settings' && (
            <SettingsScreen
              session={session}
              cloudUrl={cloudUrl}
              onCloudUrlChanged={setCloudUrlState}
              onLogout={async () => {
                await clearSession();
                setSession(null);
              }}
            />
          )}
        </View>

        <SafeAreaView edges={['bottom']} style={styles.tabBarWrap}>
          <View style={styles.tabBar}>
            {tabs.map((t) => {
              const active = tab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setTab(t.id)}
                  style={styles.tabItem}
                >
                  <Ionicons name={t.icon} size={21} color={active ? '#008F91' : '#64748B'} />
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </SafeAreaView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: { flex: 1, backgroundColor: '#003F46', justifyContent: 'center', alignItems: 'center', gap: 12 },
  bootText: { color: '#CCFBF1', fontSize: 13, fontWeight: '700' },
  shell: { flex: 1, backgroundColor: '#003F46' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#003F46'
  },
  topTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  topSub: { color: '#99F6E4', fontSize: 11, maxWidth: 210 },
  cloudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16,185,129,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99
  },
  greenDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' },
  cloudPillText: { color: '#D1FAE5', fontSize: 11, fontWeight: '700' },
  tabBarWrap: { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  tabBar: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 8 },
  tabItem: { alignItems: 'center', gap: 2, minWidth: 56 },
  tabLabel: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  tabLabelActive: { color: '#008F91' }
});

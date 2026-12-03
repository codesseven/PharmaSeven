import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { loginToCloud, setCloudUrl, MobileSession } from '../services/cloudApi';

interface Props {
  cloudUrl: string;
  onCloudUrlChanged: (url: string) => void;
  onLoggedIn: (session: MobileSession) => void;
}

export const LoginScreen: React.FC<Props> = ({
  cloudUrl,
  onCloudUrlChanged,
  onLoggedIn
}) => {
  const [identifier, setIdentifier] = useState('retail@pharmaseven.com');
  const [password, setPassword] = useState('Pharma@2026');
  const [serverDraft, setServerDraft] = useState(cloudUrl);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      setError('Enter email/mobile and password.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (showServerConfig && serverDraft.trim()) {
        const updated = await setCloudUrl(serverDraft);
        onCloudUrlChanged(updated);
      }
      const sess = await loginToCloud(identifier.trim(), password);
      onLoggedIn(sess);
    } catch (e: any) {
      setError(e?.message || 'Unable to sign in to PHARMA SEVEN Cloud.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBox}>
            <View style={styles.logoCircle}>
              <Ionicons name="medkit" size={32} color="#16B8B0" />
            </View>
            <Text style={styles.brandTitle}>PHARMA SEVEN</Text>
            <Text style={styles.brandSub}>iOS Cloud Pharmacy ERP • CODESSEVEN</Text>
            <View style={styles.onlineChip}>
              <View style={styles.onlineDot} />
              <Text style={styles.onlineText}>PHARMA SEVEN Cloud Connected</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Store Sign In</Text>

            {error ? <Text style={styles.errBanner}>{error}</Text> : null}

            <Text style={styles.label}>Email / Mobile / Store Code</Text>
            <TextInput
              value={identifier}
              onChangeText={setIdentifier}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="retail@pharmaseven.com"
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter password"
              style={styles.input}
            />

            {showServerConfig && (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.label}>Cloud Backend API URL</Text>
                <TextInput
                  value={serverDraft}
                  onChangeText={setServerDraft}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="http://192.168.1.10:5000"
                  style={styles.input}
                />
              </View>
            )}

            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              style={styles.loginBtn}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="log-in-outline" size={20} color="#fff" />
              )}
              <Text style={styles.loginText}>{loading ? 'Signing in...' : 'Sign In to Cloud ERP'}</Text>
            </TouchableOpacity>

            <View style={styles.presetRow}>
              <Text style={styles.presetHeading}>Quick Store Accounts:</Text>
              <View style={styles.presets}>
                {[
                  { label: 'Retail', email: 'retail@pharmaseven.com' },
                  { label: 'Wholesale', email: 'dist@pharmaseven.com' },
                  { label: 'Hospital', email: 'hospital@pharmaseven.com' }
                ].map((p) => (
                  <TouchableOpacity
                    key={p.label}
                    onPress={() => {
                      setIdentifier(p.email);
                      setPassword('Pharma@2026');
                    }}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetChipText}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setShowServerConfig(!showServerConfig)}
              style={styles.serverToggle}
            >
              <Text style={styles.serverToggleText}>
                {showServerConfig ? 'Hide Cloud Endpoint' : `Cloud Endpoint: ${cloudUrl}`}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#003F46' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20 },
  brandBox: { alignItems: 'center', marginBottom: 22 },
  logoCircle: {
    width: 66,
    height: 66,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10
  },
  brandTitle: { fontSize: 26, fontWeight: '900', color: '#FFFFFF', letterSpacing: 0.5 },
  brandSub: { fontSize: 12, color: '#99F6E4', marginTop: 2 },
  onlineChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 99
  },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399' },
  onlineText: { color: '#D1FAE5', fontSize: 11, fontWeight: '700' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 14
  },
  cardTitle: { fontSize: 18, fontWeight: '800', color: '#003F46', marginBottom: 14 },
  errBanner: {
    backgroundColor: '#FEF2F2',
    color: '#B91C1C',
    fontSize: 12,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    fontWeight: '600'
  },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    backgroundColor: '#F8FAFC',
    color: '#0F172A',
    marginBottom: 12
  },
  loginBtn: {
    backgroundColor: '#008F91',
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 4
  },
  loginText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  presetRow: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  presetHeading: { fontSize: 11, color: '#64748B', fontWeight: '700', marginBottom: 8 },
  presets: { flexDirection: 'row', gap: 8 },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4'
  },
  presetChipText: { fontSize: 12, fontWeight: '700', color: '#008F91' },
  serverToggle: { marginTop: 14, alignItems: 'center' },
  serverToggleText: { fontSize: 11, color: '#64748B', fontWeight: '600' }
});

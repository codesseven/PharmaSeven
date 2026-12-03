import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert
} from 'react-native';
import { cloudFetch, MobileSession, setCloudUrl } from '../services/cloudApi';

interface Props {
  session: MobileSession;
  cloudUrl: string;
  onCloudUrlChanged: (url: string) => void;
  onLogout: () => void;
}

export const SettingsScreen: React.FC<Props> = ({
  session,
  cloudUrl,
  onCloudUrlChanged,
  onLogout
}) => {
  const [urlDraft, setUrlDraft] = useState(cloudUrl);
  const [licenseInfo, setLicenseInfo] = useState<any>(null);

  useEffect(() => {
    cloudFetch(`/tenant/my-license?tenantId=${encodeURIComponent(session.tenantId)}`)
      .then(setLicenseInfo)
      .catch(() => {});
  }, [session.tenantId]);

  const saveServer = async () => {
    if (!urlDraft.trim()) return;
    const saved = await setCloudUrl(urlDraft);
    onCloudUrlChanged(saved);
    Alert.alert('Cloud URL Saved', `Mobile client will connect to:\n${saved}`);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.title}>Active Store &amp; Account</Text>
        <Text style={styles.row}>Store: {session.businessName} ({session.tenantId})</Text>
        <Text style={styles.row}>User: {session.user.name} ({session.user.email})</Text>
        <Text style={styles.row}>Role: {session.user.role}</Text>
        <Text style={styles.policyNote}>
          Mobile Mode Policy: Strictly Cloud-Dependent. Zero local offline ERP or billing is stored on iOS/Android.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Subscription &amp; Cloud License</Text>
        <Text style={styles.row}>Status: {licenseInfo?.license?.status || 'ACTIVE'}</Text>
        <Text style={styles.row}>Days Remaining: {licenseInfo?.daysRemaining ?? '—'}</Text>
        <Text style={styles.row}>Key: {licenseInfo?.license?.licenseKey || 'Managed on Cloud'}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.title}>Central Cloud Backend URL</Text>
        <TextInput
          value={urlDraft}
          onChangeText={setUrlDraft}
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
        <TouchableOpacity onPress={saveServer} style={styles.saveBtn}>
          <Text style={styles.saveText}>Update Cloud Endpoint</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
        <Text style={styles.logoutText}>Sign Out Safely</Text>
      </TouchableOpacity>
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
  title: { fontSize: 14, fontWeight: '800', color: '#003F46', marginBottom: 8 },
  row: { fontSize: 12, color: '#334155', marginBottom: 4, fontWeight: '600' },
  policyNote: {
    marginTop: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F0FDFA',
    color: '#0F766E',
    fontSize: 11,
    fontWeight: '700'
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    backgroundColor: '#F8FAFC',
    marginBottom: 10
  },
  saveBtn: { backgroundColor: '#008F91', paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  saveText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  logoutBtn: { backgroundColor: '#FEE2E2', paddingVertical: 13, borderRadius: 14, alignItems: 'center', marginTop: 6 },
  logoutText: { color: '#B91C1C', fontWeight: '800', fontSize: 14 }
});

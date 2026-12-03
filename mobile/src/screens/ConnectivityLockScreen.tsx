import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  cloudUrl: string;
  errorMessage?: string;
  onRetry: (newUrl?: string) => Promise<void>;
}

export const ConnectivityLockScreen: React.FC<Props> = ({
  cloudUrl,
  errorMessage,
  onRetry
}) => {
  const [editingUrl, setEditingUrl] = useState(false);
  const [draftUrl, setDraftUrl] = useState(cloudUrl);
  const [checking, setChecking] = useState(false);

  const handleRetry = async () => {
    setChecking(true);
    try {
      await onRetry(editingUrl ? draftUrl : undefined);
    } finally {
      setChecking(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconWrap}>
          <Ionicons name="cloud-offline-outline" size={44} color="#DC2626" />
        </View>
        <Text style={styles.badge}>MOBILE CLOUD-ONLY POLICY</Text>
        <Text style={styles.title}>Internet Connection Required</Text>
        <Text style={styles.desc}>
          PHARMA SEVEN iOS &amp; Android applications are strictly cloud-dependent. ERP operations and mobile billing are disabled while offline. Emergency 24h Offline POS is permitted only on Windows Desktop terminals.
        </Text>

        {errorMessage ? <Text style={styles.errorBox}>{errorMessage}</Text> : null}

        {editingUrl ? (
          <View style={styles.urlBox}>
            <Text style={styles.urlLabel}>Central Cloud API URL</Text>
            <TextInput
              value={draftUrl}
              onChangeText={setDraftUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://api.pharmaseven.codesseven.com"
              style={styles.input}
            />
          </View>
        ) : (
          <Text style={styles.urlHint}>Server: {cloudUrl}</Text>
        )}

        <TouchableOpacity
          onPress={handleRetry}
          disabled={checking}
          style={styles.retryBtn}
          activeOpacity={0.85}
        >
          {checking ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="refresh" size={18} color="#fff" />
          )}
          <Text style={styles.retryText}>
            {checking ? 'Checking Cloud Server...' : 'Retry Cloud Connection'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setEditingUrl(!editingUrl)}
          style={styles.linkBtn}
        >
          <Text style={styles.linkText}>
            {editingUrl ? 'Cancel Server Edit' : 'Configure Store LAN / Cloud Server URL'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#003F46',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center'
  },
  iconWrap: {
    width: 76,
    height: 76,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14
  },
  badge: {
    backgroundColor: '#FEE2E2',
    color: '#991B1B',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    marginBottom: 10
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#003F46',
    textAlign: 'center',
    marginBottom: 8
  },
  desc: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 14
  },
  errorBox: {
    width: '100%',
    backgroundColor: '#FFF1F2',
    color: '#BE123C',
    fontSize: 11,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    textAlign: 'center'
  },
  urlBox: {
    width: '100%',
    marginBottom: 12
  },
  urlLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC'
  },
  urlHint: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 14
  },
  retryBtn: {
    width: '100%',
    backgroundColor: '#008F91',
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  },
  linkBtn: {
    marginTop: 14,
    paddingVertical: 4
  },
  linkText: {
    color: '#008F91',
    fontSize: 12,
    fontWeight: '700'
  }
});

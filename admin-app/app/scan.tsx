import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { extractPassToken } from '@/lib/checkin';
import { Colors, Radius } from '@/constants/theme';

interface CheckInResult {
  confirmation_code: string;
  guest_name: string;
  hotel_name: string;
  room_name: string;
  check_in: string;
  check_out: string;
  checked_in_at: string;
}

export default function ScanScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [manual, setManual] = useState('');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<CheckInResult | null>(null);
  const locked = useRef(false);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    locked.current = false;
    setResult(null);
    setMessage('');
    setLoading(true);
    if (!user) { setAllowed(false); setLoading(false); return; }
    supabase.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => { if (mounted) { setAllowed(Boolean(data)); setLoading(false); } });
    return () => { mounted = false; };
  }, [user]));

  const verify = async (payload: string) => {
    if (locked.current || !allowed) return;
    locked.current = true;
    setMessage('');
    setResult(null);
    const token = extractPassToken(payload);
    if (!token) {
      setMessage('Invalid StayHaven QR. Scan a guest reservation pass, not a confirmation code.');
      return;
    }
    const { data, error } = await supabase.rpc('verify_booking_check_in', { p_token: token });
    if (error) setMessage(error.message);
    else setResult(data as CheckInResult);
  };

  const reset = () => { locked.current = false; setMessage(''); setResult(null); setManual(''); };

  return (
    <SafeAreaView style={styles.safe}>
      <Pressable onPress={() => router.back()} style={styles.back}><Text style={styles.backText}>‹  Admin Console</Text></Pressable>
      <Text style={styles.title}>Scan guest pass</Text>
      <Text style={styles.sub}>A valid pass checks the guest in once on their arrival date.</Text>
      {loading ? <ActivityIndicator style={{ marginTop: 50 }} color={Colors.accent} /> : !allowed ? (
        <View style={styles.center}><Text style={styles.error}>Admin access required. Sign in with an account in public.admin_users.</Text></View>
      ) : (
        <View style={styles.content}>
          {permission?.granted ? (
            <View style={styles.cameraWrap}>
              <CameraView style={styles.camera} facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={locked.current ? undefined : ({ data }) => verify(data)} />
              <View pointerEvents="none" style={styles.frame} />
            </View>
          ) : (
            <Pressable onPress={requestPermission} style={styles.grant}><Text style={styles.grantText}>Allow Camera to Scan QR Codes</Text></Pressable>
          )}

          <Text style={styles.manualLabel}>No camera? Paste the full QR payload for testing:</Text>
          <TextInput value={manual} onChangeText={setManual} style={styles.input}
            autoCapitalize="none" placeholder="stayhaven:booking:xxxxxxxx-..." />
          <Pressable onPress={() => verify(manual)} style={styles.verifyBtn}>
            <Text style={styles.verifyText}>Verify Pass</Text>
          </Pressable>
          {result && <View style={styles.success}>
            <Text style={styles.successTitle}>Checked in · {result.confirmation_code}</Text>
            <Text style={styles.detail}>{result.guest_name} · {result.hotel_name}</Text>
            <Text style={styles.detail}>{result.room_name} · {result.check_in} to {result.check_out}</Text>
          </View>}
          {!!message && <View style={styles.errorBox}><Text style={styles.error}>{message}</Text></View>}
          {(result || message) && <Pressable onPress={reset} style={styles.reset}><Text style={styles.resetText}>Scan another pass</Text></Pressable>}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg }, back: { paddingHorizontal: 18, paddingTop: 14 },
  backText: { fontSize: 14, color: Colors.accent, fontWeight: '700' },
  title: { marginHorizontal: 18, marginTop: 18, fontSize: 25, color: Colors.ink, fontWeight: '700' },
  sub: { marginHorizontal: 18, marginTop: 4, fontSize: 13, color: Colors.muted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { flex: 1, padding: 18 },
  cameraWrap: { height: 260, borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.ink },
  camera: { flex: 1 }, frame: { position: 'absolute', left: '20%', right: '20%', top: 25, bottom: 25, borderWidth: 3, borderColor: '#FFFFFF', borderRadius: Radius.md },
  grant: { height: 120, borderRadius: Radius.lg, backgroundColor: Colors.neutralBg, justifyContent: 'center', alignItems: 'center' },
  grantText: { color: Colors.accent, fontWeight: '700' },
  manualLabel: { color: Colors.muted, fontSize: 12, marginTop: 20, marginBottom: 8 },
  input: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border, padding: 12, borderRadius: Radius.md, fontSize: 13, color: Colors.ink },
  verifyBtn: { backgroundColor: Colors.accent, padding: 13, alignItems: 'center', borderRadius: Radius.md, marginTop: 10 },
  verifyText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  success: { backgroundColor: Colors.successBg, borderRadius: Radius.md, padding: 14, marginTop: 15 },
  successTitle: { color: Colors.success, fontWeight: '700', fontSize: 15 },
  detail: { color: Colors.ink, fontSize: 12, marginTop: 4 },
  errorBox: { backgroundColor: Colors.dangerBg, borderRadius: Radius.md, padding: 14, marginTop: 15 },
  error: { color: Colors.danger, fontSize: 13 },
  reset: { marginTop: 14, alignItems: 'center', padding: 10 },
  resetText: { color: Colors.accent, fontWeight: '700', fontSize: 13 },
});

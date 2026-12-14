import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { Colors, Radius } from '@/constants/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? '');
      setPhone(profile.phone ?? '');
    }
  }, [profile]);


  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim() })
      .eq('id', user.id);
    setSaving(false);
    if (error) {
      Alert.alert('Update failed', error.message);
    } else {
      await refreshProfile();
      Alert.alert('Saved', 'Your guest profile has been updated.');
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Your StayHaven Account</Text>
        <Text style={styles.sub}>Sign in or create an account to book suites and save favorites.</Text>
        <Pressable onPress={() => router.push('/(auth)/login')} style={styles.primaryBtn}>
          <Text style={styles.primaryText}>Sign In</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/(auth)/register')} style={styles.ghostBtn}>
          <Text style={styles.ghostText}>Create Account</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const initials = (fullName || user.email || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <Text style={styles.heading}>Profile</Text>

      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.name}>{fullName || 'StayHaven Guest'}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <View style={styles.tier}>
          <Text style={styles.tierText}>{profile?.membership_tier ?? 'Voyager Member'}</Text>
        </View>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Full Name</Text>
        <TextInput value={fullName} onChangeText={setFullName} style={styles.input} placeholder="Your full name" />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          style={styles.input}
          placeholder="+1 (555) 000-0000"
          keyboardType="phone-pad"
        />

        <Pressable onPress={handleSave} disabled={saving} style={styles.primaryBtn}>
          <Text style={styles.primaryText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
        </Pressable>

        <Pressable onPress={signOut} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg, padding: 18 },
  heading: { fontSize: 26, fontWeight: '700', color: Colors.ink, marginBottom: 16 },
  card: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: 20,
    alignItems: 'center',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '700', color: Colors.accent },
  name: { fontSize: 18, fontWeight: '700', color: Colors.ink, marginTop: 10 },
  email: { fontSize: 13, color: Colors.muted, marginTop: 2 },
  tier: {
    marginTop: 10,
    backgroundColor: Colors.neutralBg,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  tierText: { fontSize: 11, fontWeight: '700', color: Colors.accent },
  form: { marginTop: 20 },
  label: { fontSize: 12, fontWeight: '600', color: Colors.muted, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: Colors.ink,
  },
  primaryBtn: {
    marginTop: 20,
    backgroundColor: Colors.accent,
    paddingVertical: 13,
    paddingHorizontal: 24,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  logoutBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  logoutText: { color: Colors.danger, fontWeight: '600', fontSize: 13 },
  center: { flex: 1, backgroundColor: Colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28 },
  title: { fontSize: 20, fontWeight: '700', color: Colors.ink },
  sub: { fontSize: 13, color: Colors.muted, textAlign: 'center', marginTop: 6 },
  ghostBtn: { marginTop: 12, padding: 10 },
  ghostText: { color: Colors.accent, fontWeight: '600', fontSize: 14 },
});

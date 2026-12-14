import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { Colors, Radius } from '@/constants/theme';

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      Alert.alert('Check details', 'Enter your name, valid email, and a password of 6+ characters.');
      return;
    }
    setLoading(true);
    const { error } = await signUp(email, password, fullName);
    setLoading(false);
    if (error) {
      Alert.alert('Sign up failed', error);
    } else {
      Alert.alert(
        'Account created',
        'Welcome to StayHaven! Check your inbox if email confirmation is enabled.',
        [{ text: 'Continue', onPress: () => router.back() }]
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <Pressable onPress={() => router.back()} style={styles.closeBtn}>
        <Ionicons name="close" size={22} color={Colors.ink} />
      </Pressable>

      <View style={styles.content}>
        <Text style={styles.brand}>STAYHAVEN</Text>
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.sub}>Join to book curated boutique hotels worldwide.</Text>

        <Text style={styles.label}>Full Name</Text>
        <TextInput value={fullName} onChangeText={setFullName} placeholder="Maya Lin" style={styles.input} />

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="Minimum 6 characters"
          style={styles.input}
        />

        <Pressable onPress={handleSubmit} disabled={loading} style={styles.btn}>
          <Text style={styles.btnText}>{loading ? 'Creating...' : 'Create Account'}</Text>
        </Pressable>

        <Pressable onPress={() => router.replace('/(auth)/login')} style={styles.link}>
          <Text style={styles.linkText}>
            Already have an account? <Text style={{ color: Colors.accent, fontWeight: '700' }}>Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg, padding: 20 },
  closeBtn: {
    alignSelf: 'flex-end',
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.neutralBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { marginTop: 24 },
  brand: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, color: Colors.accent },
  title: { fontSize: 28, fontWeight: '700', color: Colors.ink, marginTop: 6 },
  sub: { fontSize: 14, color: Colors.muted, marginTop: 4, marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '600', color: Colors.muted, marginBottom: 6, marginTop: 12 },
  input: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 15,
    color: Colors.ink,
  },
  btn: {
    marginTop: 24,
    backgroundColor: Colors.accent,
    height: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  link: { marginTop: 18, alignItems: 'center' },
  linkText: { fontSize: 13, color: Colors.muted },
});

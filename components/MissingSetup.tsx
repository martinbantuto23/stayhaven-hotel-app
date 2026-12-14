import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

export function MissingSetup({ appName }: { appName: string }) {
  return <SafeAreaView style={styles.screen}>
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.brand}>STAYHAVEN</Text>
      <Text style={styles.title}>Connect Supabase first</Text>
      <Text style={styles.text}>Your {appName} has no Supabase Project URL or public key yet. This is setup, not a phone or Wi-Fi error.</Text>
      <View style={styles.steps}>
        <Text style={styles.step}>1. On your computer, create a file named .env in THIS app's project folder (beside package.json). Do not edit .env.example alone.</Text>
        <Text style={styles.step}>2. Find the Project URL and publishable/anon key in Supabase Dashboard, Project Settings. Never use the service_role or secret key.</Text>
        <Text style={styles.code}>EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co</Text>
        <Text style={styles.code}>EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_KEY</Text>
        <Text style={styles.step}>3. Stop Expo with Ctrl+C. Run npx expo start -c, then reopen the app in Expo Go.</Text>
      </View>
      <Text style={styles.hint}>The guest app and admin-app each require their own .env file with the same project credentials.</Text>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FAF8F5' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 26 },
  brand: { color: '#A15C38', fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  title: { color: '#1C1917', fontSize: 27, fontWeight: '700', marginTop: 8, marginBottom: 12 },
  text: { color: '#57534E', lineHeight: 22, fontSize: 14 },
  steps: { marginTop: 20, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 17, gap: 13, borderWidth: 1, borderColor: '#E7E5E0' },
  step: { color: '#44403C', lineHeight: 20, fontSize: 13 },
  code: { color: '#824729', backgroundColor: '#F5EAE3', padding: 8, borderRadius: 7, fontSize: 10 },
  hint: { fontSize: 12, lineHeight: 18, color: '#78716C', marginTop: 18 },
});

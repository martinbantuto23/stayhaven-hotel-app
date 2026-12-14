import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { MissingSetup } from '@/components/MissingSetup';
import { Colors } from '@/constants/theme';

export default function AdminLayout() {
  if (!isSupabaseConfigured) return <SafeAreaProvider><MissingSetup appName="staff app" /></SafeAreaProvider>;
  return <SafeAreaProvider><AuthProvider><StatusBar style="dark" />
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="scan" />
    </Stack>
  </AuthProvider></SafeAreaProvider>;
}

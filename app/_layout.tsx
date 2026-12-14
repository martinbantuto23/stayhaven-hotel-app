import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';
import { MissingSetup } from '@/components/MissingSetup';
import { Colors } from '@/constants/theme';

export default function RootLayout() {
  if (!isSupabaseConfigured) return <SafeAreaProvider><MissingSetup appName="guest app" /></SafeAreaProvider>;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: Colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="(auth)/login" options={{ presentation: 'modal' }} />
          <Stack.Screen name="(auth)/register" options={{ presentation: 'modal' }} />
          <Stack.Screen name="pass/[id]" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="hotel/[id]" />
          <Stack.Screen name="booking/[roomId]" />
        </Stack>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

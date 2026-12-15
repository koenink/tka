import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import React from 'react';
import { useApp } from '../../src/state/AppContext';
import { colors } from '../../src/ui/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function icon(name: IconName) {
  // Ikon menerima ColorValue dari React Navigation; Ionicons hanya menerima string.
  return ({ color, size }: { color: unknown; size: number }) => <Ionicons name={name} size={size} color={String(color)} />;
}

export default function TabsLayout() {
  const { profile } = useApp();
  if (!profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="practice" options={{ title: 'Latihan', tabBarIcon: icon('book-outline') }} />
      <Tabs.Screen name="stats" options={{ title: 'Statistik', tabBarIcon: icon('stats-chart-outline') }} />
      <Tabs.Screen name="leaderboard" options={{ title: 'Peringkat', tabBarIcon: icon('trophy-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('person-outline') }} />
    </Tabs>
  );
}

import { Redirect } from 'expo-router';
import { useApp } from '../src/state/AppContext';

export default function Index() {
  const { profile } = useApp();
  return <Redirect href={profile ? '/(tabs)' : '/onboarding'} />;
}

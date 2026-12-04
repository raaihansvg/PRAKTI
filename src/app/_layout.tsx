import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PraktiProvider, usePrakti } from '../context/PraktiContext';
import { ToastProvider } from '../components/Toast';
import { NotifikasiProvider } from '../features/notifikasi/NotifikasiContext';
import { useAuthSession } from '../features/auth/useAuthSession';
import { SessionErrorScreen } from '../features/auth/SessionErrorScreen';
import { AuthScreen } from '../screens/auth/AuthScreen';

function Routes() {
  const { ready, issue, retry } = useAuthSession();
  const { currentUser } = usePrakti();
  if (!ready) return <ActivityIndicator />;
  if (issue) return issue.kind === 'missing' || issue.kind === 'verification'
    ? <AuthScreen sessionMessage={issue.message} onRetrySession={retry} onAuthenticated={retry} />
    : <SessionErrorScreen issue={issue} onRetry={retry} />;
  return <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="index" />
    <Stack.Screen name="pembayaran" />
    <Stack.Protected guard={!currentUser}><Stack.Screen name="login" /></Stack.Protected>
    <Stack.Protected guard={!!currentUser}><Stack.Screen name="[role]" /></Stack.Protected>
  </Stack>;
}
export default function RootLayout() {
  return <SafeAreaProvider><PraktiProvider><NotifikasiProvider><ToastProvider>
    <StatusBar style="light" /><Routes />
  </ToastProvider></NotifikasiProvider></PraktiProvider></SafeAreaProvider>;
}

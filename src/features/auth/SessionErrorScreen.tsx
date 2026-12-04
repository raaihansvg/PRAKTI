import { useState } from 'react';
import { View } from 'react-native';
import { ErrorState } from '../../components/ErrorState';
import { Button } from '../../components/Button';
import { logoutUser } from '../../services/authService';
import { colors, spacing } from '../../theme';
import type { SessionIssue } from './session';

export function SessionErrorScreen({ issue, onRetry }: { issue: SessionIssue; onRetry: () => void }) {
  const [logoutError, setLogoutError] = useState('');
  return <View style={{ flex: 1, backgroundColor: colors.background, paddingBottom: spacing.xl }}>
    <ErrorState title={issue.kind === 'temporary' ? 'Profil belum dapat dimuat' : 'Akses akun perlu diperiksa'}
      message={logoutError || issue.message} onRetry={onRetry} />
    <Button label="Keluar dan ganti akun" variant="outline" onPress={() => {
      void logoutUser().catch(() => setLogoutError('Gagal keluar. Periksa koneksi lalu coba lagi.'));
    }} />
  </View>;
}

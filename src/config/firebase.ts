export interface FirebaseSettingsInput {
  emulators?: string;
  host?: string;
  projectId?: string;
  apiKey?: string;
  appId?: string;
  authDomain?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

/** No implicit fallback to the team's project. Cloud configuration must be explicit. */
export function firebaseSettings(input: FirebaseSettingsInput, platform: string) {
  const emulators = input.emulators !== 'false';
  const projectId = input.projectId?.trim() || (emulators ? 'demo-prakti-integration' : '');
  if (projectId === 'prakti-f938a') throw new Error('Project tim tidak boleh dipakai untuk demo pribadi. Atur project Firebase pribadi.');
  if (emulators && !projectId.startsWith('demo-')) throw new Error('Mode emulator hanya menerima project demo-.');
  if (!emulators && (!projectId || !input.apiKey || !input.appId || projectId.startsWith('demo-'))) {
    throw new Error('Konfigurasi Firebase pribadi belum lengkap. Isi project ID, API key publik dan app ID sebelum menonaktifkan emulator.');
  }
  const host = input.host?.trim() || (platform === 'android' ? '10.0.2.2' : '127.0.0.1');
  if (emulators && !/^(localhost|127\.0\.0\.1|10\.0\.2\.2|(?:\d{1,3}\.){3}\d{1,3})$/.test(host)) {
    throw new Error('Host emulator harus hostname lokal atau alamat IP tanpa protokol/port.');
  }
  return {
    emulators, host,
    config: {
      projectId,
      apiKey: input.apiKey || 'demo-key',
      appId: input.appId || 'demo-app',
      authDomain: input.authDomain || `${projectId}.firebaseapp.com`,
      ...(input.storageBucket ? { storageBucket: input.storageBucket } : {}),
      ...(input.messagingSenderId ? { messagingSenderId: input.messagingSenderId } : {}),
    },
  };
}

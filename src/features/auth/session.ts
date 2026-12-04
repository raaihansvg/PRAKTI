import { doc, onSnapshot } from 'firebase/firestore';
import { subscribeAuth, toCurrentUser, type UserProfile } from '../../services/authService';
import { auth, db } from '../../services/firebase';
import type { CurrentUser } from '../../types';

export interface SessionIssue {
  kind: 'temporary' | 'denied' | 'missing' | 'verification' | 'invalid';
  message: string;
}
export interface SessionState {
  ready: boolean;
  issue: SessionIssue | null;
}

/** One authority for entering protected routes; Auth and profile-read failures are distinct. */
export function watchAuthSession(
  masuk: (user: CurrentUser) => void,
  keluar: () => void,
  publish: (state: SessionState) => void,
) {
  let generation = 0;
  let uid: string | undefined;
  let stopProfile: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const clearTimer = () => clearTimeout(timer);
  const issue = (kind: SessionIssue['kind'], message: string) => {
    clearTimer();
    if (kind !== 'temporary') keluar();
    publish({ ready: true, issue: { kind, message } });
  };
  const stopAuth = subscribeAuth(user => {
    const request = ++generation;
    stopProfile?.(); clearTimer();
    if (!user) {
      uid = undefined; keluar(); publish({ ready: true, issue: null }); return;
    }
    if (uid !== user.uid) keluar();
    uid = user.uid;
    publish({ ready: false, issue: null });
    const active = () => request === generation && auth.currentUser?.uid === user.uid;
    timer = setTimeout(() => {
      if (active()) issue('temporary', 'Profil belum dapat dikonfirmasi ke server. Periksa koneksi lalu coba lagi. Akun Firebase Anda tetap masuk.');
    }, 12000);
    stopProfile = onSnapshot(doc(db, 'users', user.uid), { includeMetadataChanges: true }, snapshot => {
      if (!active() || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
      if (!snapshot.exists()) {
        issue('missing', 'Profil akun belum ditemukan di server. Selesaikan registrasi staf, atau hubungi koordinator untuk memeriksa profil pada project Firebase yang dipakai.'); return;
      }
      const profile = snapshot.data() as UserProfile;
      if (profile.uid !== user.uid) {
        issue('invalid', 'UID pada profil tidak cocok dengan akun. Hubungi koordinator untuk memperbaiki users/{uid}; jangan membuat akun baru.'); return;
      }
      if (profile.role !== 'praktikan' && !user.emailVerified) {
        issue('verification', 'Email staf belum terverifikasi pada sesi ini. Buka tautan email, lalu tekan Saya sudah verifikasi untuk memperbarui sesi.'); return;
      }
      try {
        const current = toCurrentUser(profile);
        clearTimer(); masuk(current); publish({ ready: true, issue: null });
      } catch {
        issue('invalid', 'Peran profil tidak didukung. Akun asisten lama perlu dimigrasikan menjadi Asprak oleh koordinator.');
      }
    }, error => {
      if (!active()) return;
      const code = error.code.replace(/^firestore\//, '');
      console.warn('Pembacaan profil sesi gagal', { code });
      if (code === 'permission-denied' || code === 'unauthenticated') {
        issue('denied', 'Akses profil ditolak. Periksa akun/project Firebase dan Rules users/{uid} bersama koordinator, lalu coba lagi. Masuk Auth saja belum menjamin akses data.');
      } else {
        issue('temporary', 'Profil gagal dibaca dari server. Periksa koneksi lalu coba lagi. Akun Firebase Anda tetap masuk.');
      }
    });
  });
  return () => { generation++; clearTimer(); stopAuth(); stopProfile?.(); };
}

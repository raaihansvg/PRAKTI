import { useEffect, useState } from 'react';
import { usePrakti } from '../../context/PraktiContext';
import { watchAuthSession, type SessionState } from './session';

export function useAuthSession() {
  const { masuk, keluar } = usePrakti();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<SessionState>({ ready: false, issue: null });
  useEffect(() => watchAuthSession(masuk, keluar, setState), [masuk, keluar, attempt]);
  return { ...state, retry: () => { setState({ ready: false, issue: null }); setAttempt(value => value + 1); } };
}

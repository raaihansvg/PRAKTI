import { Redirect } from 'expo-router';
import { usePrakti } from '../context/PraktiContext';
import * as WebBrowser from 'expo-web-browser';

WebBrowser.maybeCompleteAuthSession();

/** A payment return only opens the invoice; the signed webhook owns payment status. */
export default function PaymentReturn() {
  const { currentUser } = usePrakti();
  return <Redirect href={currentUser?.role === 'praktikan'
    ? { pathname: '/[role]/[screen]', params: { role: 'praktikan', screen: 'tagihan' } }
    : '/'} />;
}

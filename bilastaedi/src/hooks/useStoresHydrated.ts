import { useEffect, useState } from 'react';
import { usePayment } from '../store/payment';
import { useSessions } from '../store/sessions';
import { useSettings } from '../store/settings';
import { useVehicles } from '../store/vehicles';

const stores = [useSettings, useVehicles, usePayment, useSessions];

/** True þegar öll vistuð stores hafa verið lesin úr AsyncStorage. */
export function useStoresHydrated(): boolean {
  const check = () => stores.every((s) => s.persist.hasHydrated());
  const [hydrated, setHydrated] = useState(check);
  useEffect(() => {
    const unsubs = stores.map((s) => s.persist.onFinishHydration(() => setHydrated(check())));
    setHydrated(check());
    return () => unsubs.forEach((u) => u());
  }, []);
  return hydrated;
}

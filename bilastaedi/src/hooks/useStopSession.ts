import { router } from 'expo-router';
import { useState } from 'react';
import { formatPlate } from '../domain/plate';
import type { ParkingSession } from '../domain/types';
import { t } from '../i18n';
import { confirm } from '../lib/confirm';
import { errorCodeOf } from '../providers/errors';
import { useSessions } from '../store/sessions';

/** Staðfestir, lýkur stöðu og opnar kvittun. Heldur utan um hleðslu og villu. */
export function useStopSession(session: ParkingSession | undefined) {
  const stop = useSessions((s) => s.stop);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(options: { replace?: boolean } = {}) {
    if (!session || stopping) return;
    const ok = await confirm(
      t('session.confirmStopTitle'),
      t('session.confirmStopBody', { plate: formatPlate(session.plate), zone: session.zoneId }),
      t('session.stop'),
    );
    if (!ok) return;
    setStopping(true);
    setError(null);
    try {
      const receipt = await stop(session.id);
      const href = { pathname: '/kvittun/[id]' as const, params: { id: receipt.id } };
      if (options.replace) router.replace(href);
      else router.push(href);
    } catch (e) {
      setError(t(`errors.${errorCodeOf(e)}`));
    } finally {
      setStopping(false);
    }
  }

  return { run, stopping, error };
}

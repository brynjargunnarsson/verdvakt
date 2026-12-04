/**
 * Hrein föll sem ákveða HVENÆR á að minna á (prófanleg án tækis).
 * Sjálf tímasetning tilkynninga er í notifications.ts.
 */
import type { ParkingSession } from '../domain/types';
import { t } from '../i18n';
import { formatDuration } from '../lib/format';

export interface ReminderOptions {
  longSessionMinutes: number | null; // null = slökkt
  beforeMaxEndMinutes: number;
  plateLabel: string;
  zoneLabel: string;
}

export interface PlannedReminder {
  kind: 'long' | 'maxSoon' | 'maxReached';
  at: number;
  title: string;
  body: string;
}

export function planReminders(
  session: Pick<ParkingSession, 'startedAt' | 'maxEndAt'>,
  opts: ReminderOptions,
  now: number,
): PlannedReminder[] {
  const plan: PlannedReminder[] = [];
  const vars = { plate: opts.plateLabel, zone: opts.zoneLabel };
  const { maxEndAt } = session;

  if (opts.longSessionMinutes && opts.longSessionMinutes > 0) {
    const at = session.startedAt + opts.longSessionMinutes * 60_000;
    if (maxEndAt === undefined || at < maxEndAt - opts.beforeMaxEndMinutes * 60_000) {
      plan.push({
        kind: 'long',
        at,
        title: t('notifications.longTitle'),
        body: t('notifications.longBody', { ...vars, duration: formatDuration(opts.longSessionMinutes) }),
      });
    }
  }

  if (maxEndAt !== undefined) {
    const soon = maxEndAt - opts.beforeMaxEndMinutes * 60_000;
    if (soon > session.startedAt) {
      plan.push({
        kind: 'maxSoon',
        at: soon,
        title: t('notifications.maxSoonTitle'),
        body: t('notifications.maxSoonBody', { ...vars, minutes: opts.beforeMaxEndMinutes }),
      });
    }
    plan.push({
      kind: 'maxReached',
      at: maxEndAt,
      title: t('notifications.maxReachedTitle'),
      body: t('notifications.maxReachedBody', vars),
    });
  }

  return plan.filter((r) => r.at > now).sort((a, b) => a.at - b.at);
}

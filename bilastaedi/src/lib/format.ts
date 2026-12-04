/**
 * Íslensk sniðmótun. Gert handvirkt (ekki Intl) því Intl-stuðningur í Hermes
 * er misjafn milli Android og iOS. Tímar birtast í Reykjavíkurtíma (= UTC).
 */
import { strings, t } from '../i18n';
import { DAY_MS, startOfDay } from '../domain/pricing';

const pad = (n: number) => String(n).padStart(2, '0');

export function formatNumber(n: number): string {
  const sign = n < 0 ? '-' : '';
  return sign + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatIsk(n: number): string {
  return t('format.currency', { amount: formatNumber(n) });
}

export function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getUTCDate()}. ${strings().format.months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDateTime(ts: number): string {
  return t('format.dateTime', { date: formatDate(ts), time: formatTime(ts) });
}

/** „í dag kl. 09:00“, „á morgun kl. 09:00“, „á mánudag kl. 09:00“ eða dagsetning. */
export function formatRelativeDay(ts: number, now: number): string {
  const diffDays = Math.round((startOfDay(ts) - startOfDay(now)) / DAY_MS);
  const time = formatTime(ts);
  if (diffDays === 0) return t('format.today', { time });
  if (diffDays === 1) return t('format.tomorrow', { time });
  if (diffDays > 1 && diffDays < 7) {
    return t('format.onWeekday', { weekday: strings().format.weekdays[new Date(ts).getUTCDay()], time });
  }
  return formatDateTime(ts);
}

/** Tímamælir: 1:05:09 eða 05:09 */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** „1 klst. 5 mín.“ eða „45 mín.“ */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return t('common.minutesShort', { n: m });
  return m === 0 ? t('common.hoursOnly', { h }) : t('common.hoursMinutes', { h, m });
}

export function formatMinuteOfDay(minute: number): string {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
}

import { is, type Strings } from './is';

/** Skráðir textapakkar. Bæta við `en` hér þegar ensk þýðing er til. */
const catalogs: Record<string, Strings> = { is };
let current: Strings = is;

export function setLocale(locale: keyof typeof catalogs) {
  current = catalogs[locale] ?? is;
}

// Lyklar á forminu 'home.startParking' (aðeins strengir, ekki fylki)
type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string
    ? `${P}${K}`
    : T[K] extends readonly unknown[]
      ? never
      : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

export type TKey = Leaves<Strings>;

export function t(key: TKey, vars?: Record<string, string | number>): string {
  let node: unknown = current;
  for (const part of key.split('.')) node = (node as Record<string, unknown>)?.[part];
  let text = typeof node === 'string' ? node : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  }
  return text;
}

export function strings(): Strings {
  return current;
}

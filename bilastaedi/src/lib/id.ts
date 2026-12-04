/** Stutt einkvæmt auðkenni (nægir fyrir staðbundin gögn í frumgerð). */
export function newId(prefix = ''): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}${Date.now().toString(36)}${rand}`;
}

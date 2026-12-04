/**
 * Villur frá ytri kerfum. Viðmótið birtir íslensk skilaboð út frá `code`
 * (sjá i18n: errors.*), svo útfærslur eiga að varpa sínum villum í þessa kóða.
 */
export type ProviderErrorCode =
  | 'NETWORK'
  | 'TIMEOUT'
  | 'ALREADY_ACTIVE'
  | 'NOT_FOUND'
  | 'ZONE_UNAVAILABLE'
  | 'PAYMENT_DECLINED'
  | 'NO_PAYMENT_METHOD'
  | 'UNKNOWN';

export class ProviderError extends Error {
  constructor(
    public readonly code: ProviderErrorCode,
    message?: string,
    /** Má reyna aftur án hættu (aðgerðin breytti engu). */
    public readonly retryable = code === 'NETWORK' || code === 'TIMEOUT',
  ) {
    super(message ?? code);
    this.name = 'ProviderError';
  }
}

export function errorCodeOf(e: unknown): ProviderErrorCode {
  return e instanceof ProviderError ? e.code : 'UNKNOWN';
}

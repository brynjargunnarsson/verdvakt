/**
 * Stillingar hermdu kerfanna (mock). Hafa engin áhrif þegar raunverulegar
 * útfærslur eru komnar í src/providers/index.ts.
 */
export const MOCK_SIMULATION = {
  /** Töf á hverju kalli, [lágmark, hámark] í ms. */
  latencyMs: [400, 1200] as [number, number],
  /** Líkur á hermdri netvillu í hverju kalli (0 = aldrei). */
  failureRate: 0.08,
};

/**
 * True á meðan hermd kerfi eru notuð. Stýrir „hermd kvittun“-athugasemd.
 * Setja á false þegar raunverulegir providers eru komnir í src/providers/index.ts.
 */
export const USING_MOCK_PROVIDERS = true;

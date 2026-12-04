/**
 * Þjónustugjald appsins og stillingar áminninga.
 * STAÐGENGILSGILDI – ákvarðast af viðskiptalíkani og samningum.
 */
export const SERVICE_FEE = {
  /** Föst upphæð á hverja stöðu, í krónum. */
  perSessionIsk: 50,
  /** Rukka þjónustugjald þótt stöðugjald sé 0 kr. (t.d. utan gjaldskyldutíma)? */
  chargeWhenParkingFeeIsZero: false,
};

export const REMINDERS = {
  /** Sjálfgefið: minna á eftir svona margar mínútur af samfelldri stöðu. */
  defaultLongSessionMinutes: 120,
  /** Hversu mörgum mínútum fyrir hámarkstíma á að vara við. */
  beforeMaxEndMinutes: 10,
};

/** Valkostir fyrir hámarkstíma á „Leggja“-skjánum (mínútur). */
export const MAX_DURATION_OPTIONS = [30, 60, 120, 180, 240];

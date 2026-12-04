/**
 * Viðmót við kerfi sem skráir stöður í gjaldskyld stæði.
 *
 * Í dag: MockParkingProvider (hermir).
 * Síðar: BilastaedasjodurProvider sem talar við API Bílastæðasjóðs Reykjavíkur.
 *
 * Reglur fyrir útfærslur:
 *  - Öll köll eru ósamstillt og mega kasta ProviderError (sjá ../errors.ts).
 *  - Villa má aðeins verða ÁÐUR en ástandi er breytt, eða aðgerðin þarf að vera
 *    idempotent, svo appið geti reynt aftur.
 *  - `stopParking` er idempotent: ef staðan er þegar lokið (t.d. vegna
 *    hámarkstíma) skilar hún lokaniðurstöðunni.
 *  - Endanlegt stöðugjald kemur frá kerfinu (`StopParkingResult.parkingFeeIsk`).
 *    Útreikningur í appinu (domain/pricing) er aðeins áætlun á meðan staða varir.
 *
 * Bílahús (hliðakerfi) – EKKI útfært, en hönnunin gerir ráð fyrir því:
 *  - Zone.kind = 'garage' og ParkingSession.source = 'gate'.
 *  - Í bílahúsi hefur notandinn hvorki né lýkur stöðu; hliðið (t.d.
 *    númeraplötulestur) gerir það. Þá þarf provider að láta appið vita af
 *    stöðum sem hefjast/ljúka utan appsins, sjá `subscribeToSessionEvents`.
 *  - `startParking` á að hafna 'garage'-svæðum (ZONE_UNAVAILABLE).
 */
import type { ParkingSession, Zone, ZoneId } from '../../domain/types';

export interface StartParkingRequest {
  vehicleId: string;
  plate: string;
  zoneId: ZoneId;
  /** Valfrjáls hámarkstími (epoch-ms). Kerfið lýkur stöðu þá. */
  maxEndAt?: number;
}

export interface StopParkingResult {
  session: ParkingSession; // status 'ended', endedAt sett
  parkingFeeIsk: number;
  chargeableMinutes: number;
  hourlyRateIsk: number;
}

export interface ProviderCapabilities {
  /** Styður bílahús með hliðakerfi. */
  garages: boolean;
  /** Kerfið lýkur stöðu sjálft við hámarkstíma. */
  serverSideMaxEnd: boolean;
}

export type SessionEvent =
  | { type: 'started'; session: ParkingSession }
  | { type: 'ended'; result: StopParkingResult };

export interface ParkingProvider {
  readonly name: string;
  readonly capabilities: ProviderCapabilities;

  getZones(): Promise<Zone[]>;
  startParking(request: StartParkingRequest): Promise<ParkingSession>;
  stopParking(sessionId: string): Promise<StopParkingResult>;
  /** Virk staða fyrir bílnúmer, eða null. */
  getActiveSession(plate: string): Promise<ParkingSession | null>;

  /**
   * Fyrir bílahús/hliðakerfi síðar: stöður sem hefjast eða ljúka utan appsins.
   * Skilar falli sem hættir áskrift.
   */
  subscribeToSessionEvents?(listener: (event: SessionEvent) => void): () => void;
}

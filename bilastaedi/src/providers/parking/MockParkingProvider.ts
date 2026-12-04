/**
 * Hermd útfærsla á ParkingProvider. Geymir stöður í staðbundinni geymslu
 * (eins og þær væru á þjóni), hermir töf og einstaka netvillur og reiknar
 * gjald með domain/pricing og gjaldskránni í config/tariffs.
 */
import { BILLING, PUBLIC_HOLIDAYS, ZONES } from '../../config/tariffs';
import { calculateParkingFee } from '../../domain/pricing';
import type { ParkingSession, Zone } from '../../domain/types';
import { newId } from '../../lib/id';
import type { KeyValueStorage } from '../../lib/storage';
import { ProviderError } from '../errors';
import { Simulation, type SimulationOptions } from '../simulation';
import type { ParkingProvider, StartParkingRequest, StopParkingResult } from './ParkingProvider';

const STORAGE_KEY = 'mock-parking-provider/v1';

interface StoredState {
  sessions: Record<string, ParkingSession>;
  results: Record<string, StopParkingResult>;
}

export interface MockParkingProviderOptions extends SimulationOptions {
  storage: KeyValueStorage;
  zones?: Zone[];
  holidays?: readonly string[];
}

export class MockParkingProvider implements ParkingProvider {
  readonly name = 'Hermir (mock)';
  readonly capabilities = { garages: false, serverSideMaxEnd: true };

  private readonly sim: Simulation;
  private readonly storage: KeyValueStorage;
  private readonly zones: Zone[];
  private readonly holidays: readonly string[];
  private state: StoredState | null = null;

  constructor(opts: MockParkingProviderOptions) {
    this.sim = new Simulation(opts);
    this.storage = opts.storage;
    this.zones = opts.zones ?? ZONES;
    this.holidays = opts.holidays ?? PUBLIC_HOLIDAYS;
  }

  async getZones(): Promise<Zone[]> {
    await this.sim.delay();
    this.sim.maybeFail();
    return this.zones.map((z) => ({ ...z }));
  }

  async startParking(req: StartParkingRequest): Promise<ParkingSession> {
    await this.sim.delay();
    this.sim.maybeFail();
    const state = await this.load();
    const now = this.sim.now();

    const zone = this.zones.find((z) => z.id === req.zoneId);
    if (!zone || zone.kind !== 'street') {
      throw new ProviderError('ZONE_UNAVAILABLE', `Svæði ${req.zoneId} er ekki í boði`);
    }
    if (req.maxEndAt !== undefined && req.maxEndAt <= now) {
      throw new ProviderError('UNKNOWN', 'Hámarkstími er liðinn');
    }
    this.expireDue(state, now);
    const existing = Object.values(state.sessions).find(
      (s) => s.status === 'active' && s.plate === req.plate,
    );
    if (existing) throw new ProviderError('ALREADY_ACTIVE', `Virk staða er þegar til fyrir ${req.plate}`);

    const id = newId('ps_');
    const session: ParkingSession = {
      id,
      providerRef: `MOCK-${id.slice(3, 11).toUpperCase()}`,
      vehicleId: req.vehicleId,
      plate: req.plate,
      zoneId: zone.id,
      kind: zone.kind,
      source: 'app',
      startedAt: now,
      maxEndAt: req.maxEndAt,
      status: 'active',
    };
    state.sessions[id] = session;
    await this.save();
    return { ...session };
  }

  async stopParking(sessionId: string): Promise<StopParkingResult> {
    await this.sim.delay();
    this.sim.maybeFail();
    const state = await this.load();
    const session = state.sessions[sessionId];
    if (!session) throw new ProviderError('NOT_FOUND', `Staða ${sessionId} fannst ekki`);

    if (session.status === 'ended') return state.results[sessionId];
    const now = this.sim.now();
    const endedAt = session.maxEndAt !== undefined ? Math.min(now, session.maxEndAt) : now;
    const result = this.finalize(state, session, endedAt);
    await this.save();
    return result;
  }

  async getActiveSession(plate: string): Promise<ParkingSession | null> {
    await this.sim.delay();
    this.sim.maybeFail();
    const state = await this.load();
    if (this.expireDue(state, this.sim.now())) await this.save();
    const s = Object.values(state.sessions).find((x) => x.status === 'active' && x.plate === plate);
    return s ? { ...s } : null;
  }

  // --- innri föll ---

  /** Lýkur stöðum sem hafa náð hámarkstíma (eins og þjónn myndi gera). */
  private expireDue(state: StoredState, now: number): boolean {
    let changed = false;
    for (const s of Object.values(state.sessions)) {
      if (s.status === 'active' && s.maxEndAt !== undefined && s.maxEndAt <= now) {
        this.finalize(state, s, s.maxEndAt);
        changed = true;
      }
    }
    return changed;
  }

  private finalize(state: StoredState, session: ParkingSession, endedAt: number): StopParkingResult {
    const zone = this.zones.find((z) => z.id === session.zoneId);
    if (!zone) throw new ProviderError('ZONE_UNAVAILABLE');
    const fee = calculateParkingFee(session.startedAt, endedAt, zone, {
      holidays: this.holidays,
      roundUpToMinutes: BILLING.roundUpToMinutes,
    });
    const ended: ParkingSession = { ...session, status: 'ended', endedAt };
    const result: StopParkingResult = {
      session: ended,
      parkingFeeIsk: fee.feeIsk,
      chargeableMinutes: fee.chargeableMinutes,
      hourlyRateIsk: zone.hourlyRateIsk,
    };
    state.sessions[session.id] = ended;
    state.results[session.id] = result;
    return result;
  }

  private async load(): Promise<StoredState> {
    if (this.state) return this.state;
    const raw = await this.storage.getItem(STORAGE_KEY);
    this.state = raw ? (JSON.parse(raw) as StoredState) : { sessions: {}, results: {} };
    return this.state;
  }

  private async save(): Promise<void> {
    if (this.state) await this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }
}

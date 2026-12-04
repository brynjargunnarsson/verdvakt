/** Sameiginleg hermun fyrir mock-útfærslur: töf og einstaka villur. */
import { ProviderError, type ProviderErrorCode } from './errors';

export interface SimulationOptions {
  /** [lágmark, hámark] töf í ms. Sjálfgefið [300, 1200]. */
  latencyMs?: [number, number];
  /** Líkur (0–1) á tilviljanakenndri netvillu í hverju kalli. */
  failureRate?: number;
  /** Til að prófa: ákveðin slembitala. */
  random?: () => number;
  /** Til að prófa: klukka. */
  now?: () => number;
}

export class Simulation {
  private readonly latency: [number, number];
  readonly failureRate: number;
  readonly random: () => number;
  readonly now: () => number;

  constructor(opts: SimulationOptions = {}) {
    this.latency = opts.latencyMs ?? [300, 1200];
    this.failureRate = opts.failureRate ?? 0;
    this.random = opts.random ?? Math.random;
    this.now = opts.now ?? Date.now;
  }

  async delay(): Promise<void> {
    const [min, max] = this.latency;
    const ms = min + (max - min) * this.random();
    if (ms > 0) await new Promise((r) => setTimeout(r, ms));
  }

  /** Kastar villu með líkum `failureRate`. Kallað ÁÐUR en ástandi er breytt. */
  maybeFail(code: ProviderErrorCode = 'NETWORK'): void {
    if (this.failureRate > 0 && this.random() < this.failureRate) {
      throw new ProviderError(code, `Hermd villa (${code})`);
    }
  }
}

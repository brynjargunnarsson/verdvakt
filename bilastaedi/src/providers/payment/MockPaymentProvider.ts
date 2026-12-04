/**
 * Hermd greiðsluþjónusta. Engir peningar færast og engin kortanúmer eru
 * meðhöndluð. Kort sem endar á 0000 er alltaf hafnað (til að prófa villuflæði).
 */
import type { PaymentMethod } from '../../domain/types';
import { newId } from '../../lib/id';
import { ProviderError } from '../errors';
import { Simulation, type SimulationOptions } from '../simulation';
import type { AddCardInput, ChargeRequest, ChargeResult, PaymentProvider } from './PaymentProvider';

export const ALWAYS_DECLINE_LAST4 = '0000';

export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'Hermd greiðsla (mock)';
  private readonly sim: Simulation;
  /** reference → niðurstaða, svo endurtekin greiðsla rukki ekki tvisvar. */
  private readonly charges = new Map<string, ChargeResult>();

  constructor(opts: SimulationOptions = {}) {
    this.sim = new Simulation(opts);
  }

  async addCard(input: AddCardInput): Promise<PaymentMethod> {
    await this.sim.delay();
    this.sim.maybeFail();
    if (!/^\d{4}$/.test(input.last4)) throw new ProviderError('UNKNOWN', 'Ógildar síðustu 4 tölur');
    return {
      id: newId('pm_'),
      brand: input.brand,
      last4: input.last4,
      expMonth: input.expMonth,
      expYear: input.expYear,
      token: `mock_tok_${newId()}`,
    };
  }

  async removeCard(): Promise<void> {
    await this.sim.delay();
  }

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const previous = this.charges.get(req.reference);
    if (previous) return previous;
    await this.sim.delay();
    this.sim.maybeFail();
    if (req.method.last4 === ALWAYS_DECLINE_LAST4) {
      throw new ProviderError('PAYMENT_DECLINED', 'Korti hafnað (hermt)');
    }
    const result = { paymentRef: `MOCKPAY-${newId().slice(0, 10).toUpperCase()}` };
    this.charges.set(req.reference, result);
    return result;
  }
}

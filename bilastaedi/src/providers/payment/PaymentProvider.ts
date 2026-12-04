/**
 * Viðmót við greiðsluþjónustu.
 *
 * Í dag: MockPaymentProvider (hermir).
 * Síðar: t.d. Teya eða Rapyd. Raunveruleg útfærsla á ALDREI að láta appið
 * meðhöndla fullt kortanúmer: kortaskráning fer fram í hýstum reitum/SDK
 * greiðsluþjónustunnar (3-D Secure o.fl.) sem skilar token + síðustu 4 tölum.
 * Þess vegna tekur `addCard` aðeins við upplýsingum sem óhætt er að geyma.
 */
import type { PaymentMethod } from '../../domain/types';

export interface AddCardInput {
  brand: PaymentMethod['brand'];
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface ChargeRequest {
  amountIsk: number;
  method: PaymentMethod;
  /** Tilvísun okkar, t.d. auðkenni stöðu. Notuð til að koma í veg fyrir tvígreiðslu. */
  reference: string;
  description: string;
}

export interface ChargeResult {
  paymentRef: string;
}

export interface PaymentProvider {
  readonly name: string;
  addCard(input: AddCardInput): Promise<PaymentMethod>;
  removeCard(method: PaymentMethod): Promise<void>;
  /** Kastar ProviderError('PAYMENT_DECLINED') ef korti er hafnað. Idempotent m.v. `reference`. */
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

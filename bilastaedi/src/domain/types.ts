/**
 * Gagnalíkan appsins. Allar tímasetningar eru epoch-millisekúndur (number),
 * svo auðvelt sé að vista þær í AsyncStorage og bera saman.
 */

export type ZoneId = string; // t.d. 'P1'

/** Mínútur frá miðnætti, t.d. 9:00 → 540. */
export type MinuteOfDay = number;

/** Gjaldskyldutími eins dags. `null` = gjaldfrjálst allan daginn. */
export interface ChargeWindow {
  from: MinuteOfDay;
  to: MinuteOfDay; // má ekki vera fyrir `from`; 24*60 = miðnætti í lok dags
}

export interface TariffSchedule {
  /** Mánudagur–föstudagur */
  weekday: ChargeWindow | null;
  saturday: ChargeWindow | null;
  sunday: ChargeWindow | null;
  /** Almennir frídagar. Ef ekki tilgreint gildir sunnudagsreglan. */
  holiday?: ChargeWindow | null;
}

/**
 * 'street' = gjaldskylt stæði þar sem notandi hefur og lýkur stöðu.
 * 'garage' = bílahús með hliðakerfi (ekki útfært í þessari útgáfu). Þar kemur
 * upphaf/lok frá hliðinu (t.d. númeraplötulestur) en ekki notandanum.
 */
export type ZoneKind = 'street' | 'garage';

export interface Zone {
  id: ZoneId;
  name: string;
  description?: string;
  kind: ZoneKind;
  hourlyRateIsk: number;
  schedule: TariffSchedule;
}

export interface Vehicle {
  id: string;
  /** Staðlað bílnúmer, hástafir án bila/bandstrika, t.d. 'AB123'. */
  plate: string;
  nickname: string;
  isDefault: boolean;
  createdAt: number;
}

export type SessionStatus = 'active' | 'ended';

/** Hvaðan upphaf/lok stöðu kemur. 'gate' er frátekið fyrir bílahús. */
export type SessionSource = 'app' | 'gate';

export interface ParkingSession {
  id: string;
  /** Tilvísun í ytra kerfi (Bílastæðasjóð). Í mock: sama og id. */
  providerRef: string;
  vehicleId: string;
  plate: string;
  zoneId: ZoneId;
  kind: ZoneKind;
  source: SessionSource;
  startedAt: number;
  endedAt?: number;
  /** Valfrjáls hámarkstími. Staða lýkur sjálfkrafa þá. */
  maxEndAt?: number;
  status: SessionStatus;
  /** Auðkenni tímasettra áminninga, svo hægt sé að hætta við þær. */
  notificationIds?: string[];
}

export type PaymentStatus = 'paid' | 'failed';

export interface Receipt {
  id: string;
  sessionId: string;
  providerRef: string;
  zoneId: ZoneId;
  zoneName: string;
  plate: string;
  vehicleNickname: string;
  startedAt: number;
  endedAt: number;
  durationMinutes: number;
  chargeableMinutes: number;
  hourlyRateIsk: number;
  parkingFeeIsk: number;
  serviceFeeIsk: number;
  totalIsk: number;
  paymentMethodLabel: string;
  paymentStatus: PaymentStatus;
  paymentRef?: string;
  createdAt: number;
}

/**
 * Hermt greiðslukort. ALDREI er vistað fullt kortanúmer, CVC né annað
 * viðkvæmt. Raunveruleg útfærsla notar token frá greiðsluþjónustu.
 */
export interface PaymentMethod {
  id: string;
  brand: 'Visa' | 'Mastercard' | 'Annað';
  last4: string;
  expMonth: number;
  expYear: number;
  /** Token frá greiðsluþjónustu. Í mock: tilbúinn strengur. */
  token: string;
}

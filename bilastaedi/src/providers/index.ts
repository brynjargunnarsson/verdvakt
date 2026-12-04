/**
 * ============================================================================
 *  EINI STAÐURINN SEM VELUR ÚTFÆRSLUR YTRI KERFA
 * ============================================================================
 *  Þegar samningur og API-aðgangur liggur fyrir:
 *    parkingProvider = new BilastaedasjodurProvider({ ... })
 *    paymentProvider = new TeyaPaymentProvider({ ... })   // eða Rapyd o.s.frv.
 *  Restin af appinu talar aðeins við viðmótin ParkingProvider/PaymentProvider.
 * ============================================================================
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MOCK_SIMULATION } from '../config/providers';
import { MockParkingProvider } from './parking/MockParkingProvider';
import type { ParkingProvider } from './parking/ParkingProvider';
import { MockPaymentProvider } from './payment/MockPaymentProvider';
import type { PaymentProvider } from './payment/PaymentProvider';

export const parkingProvider: ParkingProvider = new MockParkingProvider({
  storage: AsyncStorage,
  ...MOCK_SIMULATION,
});

export const paymentProvider: PaymentProvider = new MockPaymentProvider(MOCK_SIMULATION);

export type { ParkingProvider, PaymentProvider };

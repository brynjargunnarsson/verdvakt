import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { REMINDERS, SERVICE_FEE } from '../config/fees';
import { formatPlate } from '../domain/plate';
import type { ParkingSession, Receipt, Vehicle, Zone } from '../domain/types';
import { ProviderError } from '../providers/errors';
import { parkingProvider, paymentProvider } from '../providers';
import { cancelReminders, scheduleReminders } from '../services/notifications';
import { completeSession, retryReceiptPayment, type ServiceDeps } from '../services/parkingService';
import { planReminders } from '../services/reminders';
import { selectDefaultMethod, usePayment } from './payment';
import { appStorage } from './persist';
import { useSettings } from './settings';
import { useVehicles } from './vehicles';
import { findZone, useZones } from './zones';

const deps: ServiceDeps = { parking: parkingProvider, payment: paymentProvider, serviceFee: SERVICE_FEE };

interface SessionsState {
  active: ParkingSession[];
  receipts: Receipt[];
  start(args: { vehicle: Vehicle; zone: Zone; maxEndAt?: number }): Promise<ParkingSession>;
  stop(sessionId: string): Promise<Receipt>;
  retryPayment(receiptId: string): Promise<Receipt>;
  /** Samstillir við provider, t.d. þegar appið opnast (stöður sem lauk við hámarkstíma). */
  reconcile(): Promise<Receipt[]>;
}

export const useSessions = create<SessionsState>()(
  persist(
    (set, get) => ({
      active: [],
      receipts: [],

      async start({ vehicle, zone, maxEndAt }) {
        if (get().active.some((s) => s.plate === vehicle.plate)) {
          throw new ProviderError('ALREADY_ACTIVE');
        }
        const session = await parkingProvider.startParking({
          vehicleId: vehicle.id,
          plate: vehicle.plate,
          zoneId: zone.id,
          maxEndAt,
        });
        const settings = useSettings.getState();
        const reminders = planReminders(
          session,
          {
            longSessionMinutes: settings.remindersEnabled ? settings.longSessionMinutes : null,
            beforeMaxEndMinutes: REMINDERS.beforeMaxEndMinutes,
            plateLabel: formatPlate(vehicle.plate),
            zoneLabel: zone.id,
          },
          Date.now(),
        );
        // Hámarkstíma-tilkynningar eru sendar þótt langtíma-áminning sé slökkt
        const toSchedule = settings.remindersEnabled ? reminders : reminders.filter((r) => r.kind !== 'long');
        const withIds: ParkingSession = { ...session, notificationIds: await scheduleReminders(toSchedule) };
        set({ active: [withIds, ...get().active] });
        return withIds;
      },

      async stop(sessionId) {
        const session = get().active.find((s) => s.id === sessionId);
        if (!session) throw new ProviderError('NOT_FOUND');
        const zone = findZone(useZones.getState().zones, session.zoneId);
        const vehicle = useVehicles.getState().vehicles.find((v) => v.id === session.vehicleId);
        const { receipt } = await completeSession(deps, {
          session,
          zone: { id: session.zoneId, name: zone?.name ?? session.zoneId },
          vehicleNickname: vehicle?.nickname ?? '',
          method: selectDefaultMethod(usePayment.getState()),
        });
        await cancelReminders(session.notificationIds);
        set({
          active: get().active.filter((s) => s.id !== sessionId),
          receipts: [receipt, ...get().receipts],
        });
        return receipt;
      },

      async retryPayment(receiptId) {
        const receipt = get().receipts.find((r) => r.id === receiptId);
        if (!receipt) throw new ProviderError('NOT_FOUND');
        const method = selectDefaultMethod(usePayment.getState());
        if (!method) throw new ProviderError('NO_PAYMENT_METHOD');
        const updated = await retryReceiptPayment(deps, receipt, method);
        set({ receipts: get().receipts.map((r) => (r.id === receiptId ? updated : r)) });
        return updated;
      },

      async reconcile() {
        const finished: Receipt[] = [];
        for (const s of get().active) {
          try {
            const remote = await parkingProvider.getActiveSession(s.plate);
            if (!remote || remote.id !== s.id) finished.push(await get().stop(s.id));
          } catch {
            // Reynum aftur næst
          }
        }
        return finished;
      },
    }),
    {
      name: 'sessions/v1',
      storage: appStorage,
      partialize: (s) => ({ active: s.active, receipts: s.receipts }),
    },
  ),
);

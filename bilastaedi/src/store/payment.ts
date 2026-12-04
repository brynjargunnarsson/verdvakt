import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PaymentMethod } from '../domain/types';
import { paymentProvider } from '../providers';
import type { AddCardInput } from '../providers/payment/PaymentProvider';
import { appStorage } from './persist';

interface PaymentState {
  /** Eitt kort í þessari útgáfu, en fylki svo auðvelt sé að styðja fleiri. */
  methods: PaymentMethod[];
  addCard(input: AddCardInput): Promise<PaymentMethod>;
  removeCard(id: string): Promise<void>;
}

export const usePayment = create<PaymentState>()(
  persist(
    (set, get) => ({
      methods: [],
      async addCard(input) {
        const method = await paymentProvider.addCard(input);
        set({ methods: [method] });
        return method;
      },
      async removeCard(id) {
        const method = get().methods.find((m) => m.id === id);
        if (method) await paymentProvider.removeCard(method);
        set({ methods: get().methods.filter((m) => m.id !== id) });
      },
    }),
    { name: 'payment/v1', storage: appStorage },
  ),
);

export const selectDefaultMethod = (s: PaymentState): PaymentMethod | null => s.methods[0] ?? null;

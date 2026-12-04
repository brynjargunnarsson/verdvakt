import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

/** Sameiginleg AsyncStorage-geymsla fyrir öll stores. */
export const appStorage = createJSONStorage(() => AsyncStorage);

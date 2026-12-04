import { router } from 'expo-router';

/** Til baka ef saga er til, annars á forsíðu (t.d. ef skjár var opnaður beint). */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

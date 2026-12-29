const SESSION_KEY = 'bizzlab:landing-intro-seen';

export function shouldPlayIntro(reducedMotion: boolean): boolean {
  if (reducedMotion || typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('intro') === '1') return true;
  if (params.get('intro') === '0') return false;
  try {
    return window.sessionStorage.getItem(SESSION_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  try {
    window.sessionStorage.setItem(SESSION_KEY, '1');
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
}

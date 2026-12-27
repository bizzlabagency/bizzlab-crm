// Penyimpanan bisa diblokir browser, jadi setiap akses dibungkus try/catch.
export function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key) ?? localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function rememberWorkspace(id: string) {
  try {
    sessionStorage.setItem('bl-workspace', id);
    localStorage.setItem('bl-workspace', id);
  } catch {
    /* abaikan */
  }
}

// Token undangan hanya disimpan di tab ini.
export function captureInvite(hash: string): string | null {
  const token = new URLSearchParams(hash.slice(1)).get('token');
  try {
    if (token) sessionStorage.setItem('bl-invite', token);
    return token ?? sessionStorage.getItem('bl-invite');
  } catch {
    return token;
  }
}

export function clearInvite() {
  try {
    sessionStorage.removeItem('bl-invite');
  } catch {
    /* abaikan */
  }
}

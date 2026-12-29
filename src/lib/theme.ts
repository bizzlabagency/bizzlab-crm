import type { UserTheme } from '@/features/auth/schemas';

const STORAGE_KEY = 'bizzlab-theme';

export const THEME_OPTIONS: ReadonlyArray<{
  id: UserTheme;
  name: string;
  badge: string;
  description: string;
  proOnly: boolean;
  preview: {
    canvas: string;
    sidebar: string;
    card: string;
    border: string;
    accent: string;
    bars: readonly string[];
  };
}> = [
  {
    id: 'default',
    name: 'Default Light',
    badge: 'Gratis',
    description: 'Tampilan terang standar yang bersih, ringan, dan fungsional.',
    proOnly: false,
    preview: {
      canvas: '#f7f8fb',
      sidebar: '#ffffff',
      card: '#ffffff',
      border: '#e4e7ee',
      accent: '#4132cd',
      bars: ['#4132cd', '#067647', '#5b6478'],
    },
  },
  {
    id: 'dark',
    name: 'Dark Mode',
    badge: 'Pro',
    description: 'Mode gelap kontras tinggi yang nyaman untuk bekerja berjam-jam.',
    proOnly: true,
    preview: {
      canvas: '#0b0f19',
      sidebar: '#131926',
      card: '#1b2336',
      border: '#253047',
      accent: '#7c74ff',
      bars: ['#7c74ff', '#34d399', '#38bdf8'],
    },
  },
  {
    id: 'pro',
    name: 'Pro Studio',
    badge: 'Pro',
    description:
      'Visual eksekutif ala preview BizzLab: pipeline multi-warna, elevasi halus, dan analitik sekilas pandang.',
    proOnly: true,
    preview: {
      canvas: '#f4f6fc',
      sidebar: '#ffffff',
      card: '#ffffff',
      border: '#cfd6ea',
      accent: '#4132cd',
      bars: ['#026aa2', '#4132cd', '#6938ef', '#b54708', '#067647'],
    },
  },
];

export function isValidTheme(value: string | null | undefined): value is UserTheme {
  return value === 'default' || value === 'dark' || value === 'pro';
}

export function readStoredTheme(): UserTheme {
  if (typeof window === 'undefined') return 'default';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return isValidTheme(raw) ? raw : 'default';
  } catch {
    return 'default';
  }
}

export function applyDocumentTheme(theme: UserTheme, persist = true): void {
  if (typeof document !== 'undefined') {
    if (theme === 'default') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }

  if (persist && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Abaikan jika storage tidak tersedia (mis. mode privat ketat).
    }
  }
}

export function clearStoredTheme(): void {
  applyDocumentTheme('default', false);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan.
    }
  }
}

/**
 * Menerapkan tema tersimpan sebelum React mount agar tidak flicker,
 * kecuali pada rute publik landing page agar desain editorial landing tetap utuh.
 */
export function initializeThemeEarly(): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === '/landing') {
    applyDocumentTheme('default', false);
    return;
  }
  applyDocumentTheme(readStoredTheme(), false);
}

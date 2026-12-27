import { FolderKanban, LayoutDashboard, UserCog, Users, Wallet } from 'lucide-react';

export const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/prospects', label: 'Prospek', icon: Users },
  { to: '/projects', label: 'Proyek', icon: FolderKanban },
  { to: '/payments', label: 'Pembayaran', icon: Wallet },
  { to: '/members', label: 'Anggota', icon: UserCog },
] as const;
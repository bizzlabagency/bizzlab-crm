import {
  Bell,
  FolderKanban,
  LayoutDashboard,
  Settings,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';

export const navigation = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/prospects', label: 'Prospek', icon: Users },
  { to: '/projects', label: 'Proyek', icon: FolderKanban },
  { to: '/payments', label: 'Pembayaran', icon: Wallet },
  { to: '/notifications', label: 'Notifikasi', icon: Bell },
  { to: '/members', label: 'Anggota', icon: UserCog },
  { to: '/settings', label: 'Pengaturan', icon: Settings },
] as const;

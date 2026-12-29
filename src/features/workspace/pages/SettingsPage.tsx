import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  roleLabel,
  workspaceApi,
  workspacesQuery,
} from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';

export function SettingsPage() {
  const { active } = useWorkspace();
  // key: reset form saat berpindah workspace.
  return <WorkspaceSettings key={active.id} />;
}

function WorkspaceSettings() {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const [name, setName] = useState(active.name);
  const canManage = active.role !== 'member';

  const rename = useMutation({
    mutationFn: (nextName: string) => workspaceApi.rename(active.id, nextName),
    onSuccess: async (updated) => {
      setName(updated.name);
      toast.success('Nama workspace diperbarui');
      await client.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    },
  });

  const shortcuts = [
    {
      to: '/pipeline',
      title: 'Pipeline Prospek',
      description: 'Atur tahap penjualan (Berjalan, Menang, Kalah) dan urutannya.',
    },
    {
      to: '/project-statuses',
      title: 'Status Proyek',
      description: 'Atur status pengerjaan proyek kustom untuk workspace ini.',
    },
    {
      to: '/categories',
      title: 'Kategori Prospek & Proyek',
      description: 'Kelola daftar kategori layanan dan bisnis untuk prospek & proyek.',
    },
    {
      to: '/members',
      title: 'Anggota & Undangan',
      description: 'Kelola anggota tim, role akses (Owner, Admin, Member), dan undangan.',
    },
    {
      to: '/account',
      title: 'Pengaturan Akun',
      description: 'Ubah nama profil, ganti password, dan keluar dari semua perangkat.',
    },
    {
      to: '/billing',
      title: 'Paket & Tagihan',
      description: 'Lihat status paket Free/Pro akun, pemakaian kuota, dan upgrade.',
    },
  ] as const;

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Pengaturan Workspace</h1>

      <div className="grid gap-6">
        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Informasi Workspace</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Slug workspace</dt>
              <dd className="mt-0.5 font-mono text-xs">{active.slug}</dd>
            </div>
            <div>
              <dt className="text-muted">Role Anda</dt>
              <dd className="mt-0.5 font-medium">{roleLabel[active.role]}</dd>
            </div>
          </dl>

          {canManage ? (
            <form
              className="mt-5 grid max-w-md gap-3 border-t border-border pt-5"
              onSubmit={(event) => {
                event.preventDefault();
                const trimmed = name.trim();
                if (trimmed.length < 2 || trimmed === active.name) return;
                rename.mutate(trimmed);
              }}
            >
              <TextField
                label="Nama workspace"
                name="name"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {rename.error && (
                <p role="alert" className="text-sm text-danger">
                  {getErrorMessage(rename.error)}
                </p>
              )}
              <div className="flex justify-start">
                <Button
                  type="submit"
                  isLoading={rename.isPending}
                  disabled={name.trim().length < 2 || name.trim() === active.name}
                >
                  Simpan perubahan
                </Button>
              </div>
            </form>
          ) : (
            <p className="mt-4 border-t border-border pt-4 text-sm text-muted">
              Hanya Owner dan Admin yang dapat mengubah nama serta konfigurasi workspace.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Konfigurasi Operasional</h2>
          <p className="mt-1 text-sm text-muted">
            Pintasan cepat ke pengaturan pipeline, status, kategori, dan anggota workspace.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {shortcuts.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-lg border border-border bg-canvas/50 p-4 transition-colors hover:bg-canvas"
              >
                <p className="font-medium text-primary">{item.title}</p>
                <p className="mt-1 text-xs text-muted">{item.description}</p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}

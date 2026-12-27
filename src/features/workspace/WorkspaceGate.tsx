import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, Outlet } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getErrorMessage } from '@/features/auth/error-message';
import { LogoutButton } from '@/features/auth/components/LogoutButton';
import { workspacesQuery } from '@/features/workspace/api';
import { WorkspaceContext } from '@/features/workspace/context';
import { CreateWorkspaceForm } from '@/features/workspace/CreateWorkspaceForm';
import { captureInvite, read, rememberWorkspace } from '@/features/workspace/storage';

export function WorkspaceGate() {
  const { data, error, refetch } = useQuery(workspacesQuery);
  const [selected, setSelected] = useState(() => read('bl-workspace'));
  const select = (id: string) => {
    rememberWorkspace(id);
    setSelected(id);
  };

  // Ada undangan yang belum diproses (misalnya setelah daftar lalu masuk).
  if (captureInvite('')) return <Navigate to="/invite" replace />;

  if (!data) {
    return (
      <div className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
        {error ? (
          <>
            <p role="alert">{getErrorMessage(error)}</p>
            <Button onClick={() => void refetch()}>Coba lagi</Button>
          </>
        ) : (
          <p role="status" className="text-muted">Memuat workspace…</p>
        )}
      </div>
    );
  }

  const active = data.find((w) => w.id === selected) ?? data[0];

  if (!active) {
    return (
      <main className="grid min-h-dvh place-items-center p-6">
        <Card className="w-full max-w-md">
          <h1 className="text-xl font-semibold">Buat workspace pertama</h1>
          <CreateWorkspaceForm onCreated={select} />
          <div className="mt-4 text-center"><LogoutButton /></div>
        </Card>
      </main>
    );
  }

  return (
    <WorkspaceContext value={{ workspaces: data, active, select }}>
      <Outlet />
    </WorkspaceContext>
  );
}

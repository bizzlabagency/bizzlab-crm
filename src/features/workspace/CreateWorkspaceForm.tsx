import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { getErrorMessage } from '@/features/auth/error-message';
import { workspaceApi, workspacesQuery } from '@/features/workspace/api';

export function CreateWorkspaceForm({ onCreated }: { onCreated: (id: string) => void }) {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const create = useMutation({
    mutationFn: workspaceApi.create,
    onSuccess: async (workspace) => {
      await client.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
      onCreated(workspace.id);
    },
  });

  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(name.trim());
      }}
    >
      <TextField label="Nama workspace" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} hint="Misalnya nama bisnis Anda" />
      {create.isError && <p role="alert" className="text-sm text-danger">{getErrorMessage(create.error)}</p>}
      <Button type="submit" className="w-full" isLoading={create.isPending} disabled={name.trim().length < 2}>
        Buat workspace
      </Button>
    </form>
  );
}

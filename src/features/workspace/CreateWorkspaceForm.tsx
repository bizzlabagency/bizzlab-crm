import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { getErrorMessage } from '@/features/auth/error-message';
import { billingSummaryQuery } from '@/features/billing/api';
import { UpgradeModal } from '@/features/billing/components/UpgradeModal';
import { workspaceApi, workspacesQuery } from '@/features/workspace/api';
import { ApiError } from '@/lib/api';

export function CreateWorkspaceForm({ onCreated }: { onCreated: (id: string) => void }) {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: workspaceApi.create,
    onSuccess: async (workspace) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true }),
        client.invalidateQueries({ queryKey: billingSummaryQuery.queryKey, exact: true }),
      ]);
      onCreated(workspace.id);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'PLAN_LIMIT_EXCEEDED') {
        setUpgradeReason(error.message);
      }
    },
  });

  const isPlanLimited =
    create.error instanceof ApiError && create.error.code === 'PLAN_LIMIT_EXCEEDED';

  return (
    <>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate(name.trim());
        }}
      >
        <TextField
          label="Nama workspace"
          value={name}
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          hint="Misalnya nama bisnis Anda"
        />
        {create.isError && (
          <div role="alert" className="space-y-2 text-sm text-danger">
            <p>{getErrorMessage(create.error)}</p>
            {isPlanLimited && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setUpgradeReason(getErrorMessage(create.error))}
              >
                Lihat Upgrade Pro
              </Button>
            )}
          </div>
        )}
        <Button
          type="submit"
          className="w-full"
          isLoading={create.isPending}
          disabled={name.trim().length < 2}
        >
          Buat workspace
        </Button>
      </form>

      <UpgradeModal
        open={upgradeReason !== null}
        onClose={() => setUpgradeReason(null)}
        reason={upgradeReason ?? undefined}
      />
    </>
  );
}

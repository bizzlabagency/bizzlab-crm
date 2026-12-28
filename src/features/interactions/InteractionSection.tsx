import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import {
  INTERACTION_TYPE_LABEL,
  interactionApi,
  interactionsKey,
  interactionsQuery,
  type Interaction,
  type InteractionEntityType,
  type InteractionInput,
  type InteractionType,
} from '@/features/interactions/api';
import { formatDateTime } from '@/features/prospects/format';
import { useWorkspace } from '@/features/workspace/context';

const selectClass = 'h-11 rounded-lg border border-border bg-surface px-3 text-sm';

export function InteractionSection({
  entityType,
  entityId,
}: {
  entityType: InteractionEntityType;
  entityId: string;
}) {
  const { active } = useWorkspace();
  const { data: user } = useQuery(currentUserQuery);
  const client = useQueryClient();

  const [type, setType] = useState<InteractionType>('note');
  const [content, setContent] = useState('');
  const [occurredAt, setOccurredAt] = useState('');
  const [removing, setRemoving] = useState<Interaction | null>(null);

  const list = useInfiniteQuery(interactionsQuery(active.id, entityType, entityId));
  const items = [
    ...new Map(
      list.data?.pages.flatMap((p) => p.interactions).map((item) => [item.id, item]),
    ).values(),
  ];

  const refresh = () =>
    client.invalidateQueries({
      queryKey: interactionsKey(active.id, entityType, entityId),
    });

  const create = useMutation({
    mutationFn: (input: InteractionInput) =>
      interactionApi.create(active.id, entityType, entityId, input),
    onSuccess: async () => {
      setContent('');
      setOccurredAt('');
      toast.success('Catatan interaksi disimpan');
      await refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (item: Interaction) =>
      interactionApi.remove(active.id, entityType, entityId, item.id),
    onSuccess: async () => {
      setRemoving(null);
      toast.success('Catatan interaksi dihapus');
      await refresh();
    },
    onError: (error) => {
      setRemoving(null);
      toast.error(getErrorMessage(error));
    },
  });

  const canDelete = (item: Interaction) =>
    active.role !== 'member' || item.createdById === user?.id;

  return (
    <section className="mt-6 border-t border-border pt-4">
      <h2 className="font-semibold">Catatan &amp; Interaksi</h2>

      <form
        className="mt-3 grid gap-3 rounded-lg border border-border bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = content.trim();
          if (!trimmed) return;
          create.mutate({
            type,
            content: trimmed,
            ...(occurredAt ? { occurredAt: new Date(occurredAt).toISOString() } : {}),
          });
        }}
      >
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor={`interaction-type-${entityId}`}>
            Jenis interaksi
          </label>
          <select
            id={`interaction-type-${entityId}`}
            value={type}
            onChange={(e) => setType(e.target.value as InteractionType)}
            className={selectClass}
          >
            {Object.entries(INTERACTION_TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor={`interaction-time-${entityId}`}>
            Waktu interaksi (opsional)
          </label>
          <input
            id={`interaction-time-${entityId}`}
            type="datetime-local"
            value={occurredAt}
            onChange={(e) => setOccurredAt(e.target.value)}
            aria-label="Waktu interaksi (opsional)"
            className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
          />
        </div>

        <label className="sr-only" htmlFor={`interaction-content-${entityId}`}>
          Isi catatan interaksi
        </label>
        <textarea
          id={`interaction-content-${entityId}`}
          required
          maxLength={2000}
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Catat hasil telepon, ringkasan meeting, email, atau tindak lanjut…"
          className="w-full rounded-lg border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-2 focus:outline-primary-soft"
        />

        {create.error && (
          <p role="alert" className="text-sm text-danger">
            {getErrorMessage(create.error)}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" isLoading={create.isPending} disabled={!content.trim()}>
            Simpan catatan
          </Button>
        </div>
      </form>

      {list.isPending && <p className="mt-3 text-sm text-muted">Memuat…</p>}
      {list.error && (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-sm text-danger">
          <p>{getErrorMessage(list.error)}</p>
          <Button
            variant="secondary"
            onClick={() => void (list.data ? list.fetchNextPage() : list.refetch())}
          >
            Coba lagi
          </Button>
        </div>
      )}
      {list.data && items.length === 0 && (
        <p className="mt-3 text-sm text-muted">Belum ada catatan interaksi.</p>
      )}

      <ul className="mt-3 grid gap-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="rounded-lg border border-border bg-surface p-4 text-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                  {INTERACTION_TYPE_LABEL[item.type]}
                </span>
                <span className="font-medium">{item.createdByName}</span>
                <span className="text-xs text-muted">{formatDateTime(item.occurredAt)}</span>
              </div>
              {canDelete(item) && (
                <button
                  type="button"
                  onClick={() => setRemoving(item)}
                  className="text-xs font-medium text-muted underline hover:text-danger"
                >
                  Hapus
                </button>
              )}
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-text">{item.content}</p>
          </li>
        ))}
      </ul>

      {list.hasNextPage && !list.error && (
        <div className="mt-3">
          <Button
            variant="secondary"
            isLoading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            Muat lebih banyak
          </Button>
        </div>
      )}

      <Modal
        open={removing !== null}
        title="Hapus catatan interaksi?"
        onClose={() => setRemoving(null)}
      >
        <p className="mt-2 text-sm text-muted">
          Catatan interaksi ini tidak akan tampil lagi di daftar.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={remove.isPending}
            onClick={() => removing && remove.mutate(removing)}
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </section>
  );
}
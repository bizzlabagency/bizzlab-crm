import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { defaultCategoryId, type Category } from '@/features/categories/api';
import type { Prospect, ProspectInput, Stage } from '@/features/prospects/api';
import { formatDateTime, toLocalInput } from '@/features/prospects/format';
import { membersQuery } from '@/features/workspace/api';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

interface Props {
  workspaceId: string;
  userId: string;
  stages: readonly Stage[];
  categories: readonly Category[];
  prospect: Prospect | null;
  isSaving: boolean;
  error: string | null;
  onSubmit: (input: ProspectInput) => void;
  onCancel: () => void;
}

export function ProspectForm({ workspaceId, userId, stages, categories, prospect, isSaving, error, onSubmit, onCancel }: Props) {
  const members = useQuery(membersQuery(workspaceId));
  const [ownerId, setOwnerId] = useState(prospect ? (prospect.ownerId ?? '') : userId);
  const [stageId, setStageId] = useState(prospect?.stageId ?? stages[0]?.id ?? '');
  const [categoryId, setCategoryId] = useState(
    prospect?.categoryId ?? defaultCategoryId(categories),
  );
  const former = ownerId !== '' && members.data && !members.data.some((m) => m.userId === ownerId);

  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (key: string) => String(data.get(key) ?? '').trim();
        const followUp = text('nextFollowUpAt');

        onSubmit({
          name: text('name'),
          company: text('company'),
          email: text('email'),
          phone: text('phone'),
          value: Number(text('value') || 0),
          stageId,
          ...(categoryId ? { categoryId } : {}),
          ownerId: ownerId || null,
          nextFollowUpAt: followUp ? new Date(followUp).toISOString() : null,
        });
      }}
    >
      <TextField label="Nama" name="name" required maxLength={150} defaultValue={prospect?.name} />
      <TextField label="Perusahaan" name="company" maxLength={150} defaultValue={prospect?.company} />
      <TextField label="Email" name="email" type="email" maxLength={254} defaultValue={prospect?.email} />
      <TextField label="Telepon" name="phone" type="tel" maxLength={30} pattern="[0-9+\(\)\-. ]*" defaultValue={prospect?.phone} />
      <TextField label="Nilai (Rp)" name="value" type="number" min={0} step={1} inputMode="numeric" defaultValue={prospect?.value ?? ''} />
      <TextField label="Follow-up" name="nextFollowUpAt" type="datetime-local" defaultValue={toLocalInput(prospect?.nextFollowUpAt ?? null)} />

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Tahap</span>
        <select className={selectClass} value={stageId} onChange={(e) => setStageId(e.target.value)}>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Kategori</span>
        <select className={selectClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Penanggung jawab</span>
        <select className={selectClass} value={ownerId} onChange={(e) => setOwnerId(e.target.value)}>
          <option value="">Belum ditentukan</option>
          {former && <option value={ownerId}>Bukan anggota lagi</option>}
          {members.data?.map((m) => (
            <option key={m.userId} value={m.userId}>{m.name}</option>
          ))}
        </select>
      </label>

      {prospect && (
        <p className="text-xs text-muted sm:col-span-2">
          Dibuat {formatDateTime(prospect.createdAt)}. Diubah {formatDateTime(prospect.updatedAt)}.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}

      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>Batal</Button>
        <Button type="submit" isLoading={isSaving}>Simpan</Button>
      </div>
    </form>
  );
}

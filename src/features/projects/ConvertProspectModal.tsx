import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { TextField } from '@/components/ui/TextField';
import { defaultCategoryId, type Category } from '@/features/categories/api';
import type { Prospect } from '@/features/prospects/api';
import {
  PROJECT_CATEGORY_LABEL,
  type ProjectCategory,
  type ProjectInput,
  type ProjectStatus,
} from '@/features/projects/api';
import { membersQuery } from '@/features/workspace/api';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

interface Props {
  open: boolean;
  workspaceId: string;
  userId: string;
  prospect: Prospect;
  prospectCategoryName?: string;
  statuses: readonly ProjectStatus[];
  categories: readonly Category[];
  isSaving: boolean;
  error: string | null;
  onSubmit: (input: ProjectInput) => void;
  onClose: () => void;
}

export function ConvertProspectModal({
  open,
  workspaceId,
  userId,
  prospect,
  prospectCategoryName,
  statuses,
  categories,
  isSaving,
  error,
  onSubmit,
  onClose,
}: Props) {
  return (
    <Modal wide open={open} title="Konversi prospek menjadi proyek" onClose={onClose}>
      {open && (
        <ConvertForm
          key={prospect.id}
          workspaceId={workspaceId}
          userId={userId}
          prospect={prospect}
          prospectCategoryName={prospectCategoryName}
          statuses={statuses}
          categories={categories}
          isSaving={isSaving}
          error={error}
          onSubmit={onSubmit}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}

function ConvertForm({
  workspaceId,
  userId,
  prospect,
  prospectCategoryName,
  statuses,
  categories,
  isSaving,
  error,
  onSubmit,
  onCancel,
}: Omit<Props, 'open' | 'onClose'> & { onCancel: () => void }) {
  const members = useQuery(membersQuery(workspaceId));
  const defaultStatusId =
    statuses.find((s) => s.type === 'active')?.id ?? statuses[0]?.id ?? '';
  const matchedCategoryId = prospectCategoryName
    ? categories.find(
        (c) => c.name.toLowerCase() === prospectCategoryName.toLowerCase(),
      )?.id
    : undefined;
  const activeProspectOwner =
    prospect.ownerId && members.data?.some((m) => m.userId === prospect.ownerId)
      ? prospect.ownerId
      : null;

  const [statusId, setStatusId] = useState(defaultStatusId);
  const [categoryId, setCategoryId] = useState(
    matchedCategoryId ?? defaultCategoryId(categories),
  );
  const [ownerId, setOwnerId] = useState(activeProspectOwner ?? userId);
  const [category, setCategory] = useState<ProjectCategory>('regular');
  const [valueInput, setValueInput] = useState(String(prospect.value));

  const isProBono = category === 'pro_bono';

  return (
    <form
      className="mt-4 grid gap-3 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const text = (key: string) => String(data.get(key) ?? '').trim();

        onSubmit({
          name: text('name'),
          company: text('company'),
          description: text('description'),
          statusId,
          ...(categoryId ? { categoryId } : {}),
          category,
          value: isProBono ? 0 : Number(valueInput || 0),
          ownerId: ownerId || null,
        });
      }}
    >
      <TextField
        label="Nama proyek"
        name="name"
        required
        maxLength={150}
        defaultValue={prospect.name}
      />
      <TextField
        label="Perusahaan / Klien"
        name="company"
        maxLength={150}
        defaultValue={prospect.company}
      />

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Kategori proyek</span>
        <select
          className={selectClass}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Tipe kontrak</span>
        <select
          className={selectClass}
          value={category}
          onChange={(e) => setCategory(e.target.value as ProjectCategory)}
        >
          {Object.entries(PROJECT_CATEGORY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>

      <TextField
        label="Nilai (Rp)"
        name="value"
        type="number"
        min={0}
        step={1}
        inputMode="numeric"
        disabled={isProBono}
        value={isProBono ? '0' : valueInput}
        onChange={(e) => setValueInput(e.target.value)}
        hint={isProBono ? 'Proyek Pro Bono otomatis bernilai Rp0.' : undefined}
      />

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Status awal</span>
        <select
          className={selectClass}
          value={statusId}
          onChange={(e) => setStatusId(e.target.value)}
        >
          {statuses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Penanggung jawab</span>
        <select
          className={selectClass}
          value={ownerId}
          onChange={(e) => setOwnerId(e.target.value)}
        >
          <option value="">Belum ditentukan</option>
          {members.data?.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
      </label>

      <label className="text-sm font-medium sm:col-span-2">
        <span className="mb-1.5 block">Deskripsi</span>
        <textarea
          name="description"
          maxLength={2000}
          rows={3}
          defaultValue=""
          className="w-full rounded-lg border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-2 focus:outline-primary-soft"
        />
      </label>

      {error && (
        <p role="alert" className="text-sm text-danger sm:col-span-2">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" isLoading={isSaving}>
          Konversi menjadi proyek
        </Button>
      </div>
    </form>
  );
}
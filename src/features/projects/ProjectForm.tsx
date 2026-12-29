import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { defaultCategoryId, type Category } from '@/features/categories/api';
import { formatDateTime } from '@/features/prospects/format';
import {
  PROJECT_CATEGORY_LABEL,
  type Project,
  type ProjectCategory,
  type ProjectInput,
  type ProjectStatus,
} from '@/features/projects/api';
import { membersQuery } from '@/features/workspace/api';

const selectClass = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm';

interface Props {
  workspaceId: string;
  userId: string;
  statuses: readonly ProjectStatus[];
  categories: readonly Category[];
  project: Project | null;
  isSaving: boolean;
  error: string | null;
  onSubmit: (input: ProjectInput) => void;
  onCancel: () => void;
}

export function ProjectForm({
  workspaceId,
  userId,
  statuses,
  categories,
  project,
  isSaving,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const members = useQuery(membersQuery(workspaceId));
  const defaultStatusId =
    project?.statusId ??
    statuses.find((s) => s.type === 'active')?.id ??
    statuses[0]?.id ??
    '';

  const [ownerId, setOwnerId] = useState(project ? (project.ownerId ?? '') : userId);
  const [statusId, setStatusId] = useState(defaultStatusId);
  const [categoryId, setCategoryId] = useState(
    project?.categoryId ?? defaultCategoryId(categories),
  );
  const [category, setCategory] = useState<ProjectCategory>(project?.category ?? 'regular');
  const [valueInput, setValueInput] = useState(
    project && project.category !== 'pro_bono' ? String(project.value) : '',
  );

  const isProBono = category === 'pro_bono';
  const former =
    ownerId !== '' && members.data && !members.data.some((m) => m.userId === ownerId);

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
        defaultValue={project?.name}
      />
      <TextField
        label="Perusahaan / Klien"
        name="company"
        maxLength={150}
        defaultValue={project?.company}
      />

      <label className="text-sm font-medium">
        <span className="mb-1.5 block">Kategori</span>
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
        <span className="mb-1.5 block">Status</span>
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
          {former && <option value={ownerId}>Bukan anggota lagi</option>}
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
          defaultValue={project?.description ?? ''}
          className="w-full rounded-lg border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-2 focus:outline-primary-soft"
        />
      </label>

      {project && (
        <p className="text-xs text-muted sm:col-span-2">
          Dibuat {formatDateTime(project.createdAt)}. Diubah {formatDateTime(project.updatedAt)}.
        </p>
      )}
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
          Simpan
        </Button>
      </div>
    </form>
  );
}
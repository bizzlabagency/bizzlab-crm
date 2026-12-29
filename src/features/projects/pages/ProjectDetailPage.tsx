import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { CategoryBadge, StatusBadge } from '@/components/ui/SemanticBadge';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import { currentUserQuery } from '@/features/auth/queries';
import { categoriesQuery } from '@/features/categories/api';
import { InteractionSection } from '@/features/interactions/InteractionSection';
import { paymentsKey } from '@/features/payments/api';
import { ProjectPaymentsSection } from '@/features/payments/ProjectPaymentsSection';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import {
  PROJECT_CATEGORY_LABEL,
  projectApi,
  projectQuery,
  projectsKey,
  projectStatusesQuery,
  type Project,
  type ProjectInput,
} from '@/features/projects/api';
import { ProjectActivityList } from '@/features/projects/ProjectActivityList';
import { ProjectForm } from '@/features/projects/ProjectForm';
import { membersQuery } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';
import { ApiError } from '@/lib/api';
import {
  isEnhancedTheme,
  resolveCategoryTone,
  resolveContractTone,
  resolveProjectStatusTone,
} from '@/lib/semantic-badges';

export function ProjectDetailPage() {
  const { active } = useWorkspace();
  const { projectId = '' } = useParams();
  // key: dialog tidak terbawa ke workspace atau proyek lain.
  return <Detail key={`${active.id}:${projectId}`} projectId={projectId} />;
}

function Detail({ projectId }: { projectId: string }) {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const search = (location.state as { search?: string } | null)?.search;
  const back = search ? `/projects?${search}` : '/projects';

  const { data: user } = useQuery(currentUserQuery);
  const detail = useQuery(projectQuery(active.id, projectId));
  const statuses = useQuery(projectStatusesQuery(active.id));
  const categories = useQuery(categoriesQuery(active.id, 'project'));
  const members = useQuery(membersQuery(active.id));
  // Salinan saat form dibuka, supaya version yang dikirim sesuai isian.
  const [editing, setEditing] = useState<Project | null>(null);
  const [removing, setRemoving] = useState(false);
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: projectsKey(active.id) }),
      client.invalidateQueries({ queryKey: paymentsKey(active.id) }),
    ]);

  const save = useMutation({
    mutationFn: ({ target, input }: { target: Project; input: ProjectInput }) =>
      projectApi.update(active.id, target.id, { ...input, version: target.version }),
    onSuccess: async () => {
      setEditing(null);
      toast.success('Proyek disimpan');
      await refresh();
    },
    onError: refresh,
  });
  const remove = useMutation({
    mutationFn: () => projectApi.remove(active.id, projectId),
    onSuccess: async () => {
      toast.success('Proyek dihapus');
      await navigate(back, { replace: true });
      client.removeQueries({ queryKey: [...projectsKey(active.id), projectId] });
      await refresh();
    },
    onError: (error) => {
      setRemoving(false);
      toast.error(getErrorMessage(error));
    },
  });

  const backLink = (
    <Link to={back} className="text-sm text-primary underline">
      Kembali ke proyek
    </Link>
  );
  const missing = detail.error instanceof ApiError && detail.error.status === 404;

  if (missing) {
    return (
      <>
        {backLink}
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Proyek tidak ditemukan</h1>
        <p className="mt-2 text-muted">
          Proyek sudah dihapus atau bukan bagian dari workspace ini.
        </p>
      </>
    );
  }

  const p = detail.data;
  if (!p) {
    return (
      <>
        {backLink}
        {detail.error ? (
          <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 text-danger">
            <p>{getErrorMessage(detail.error)}</p>
            <Button variant="secondary" onClick={() => void detail.refetch()}>
              Coba lagi
            </Button>
          </div>
        ) : (
          <p className="mt-4 text-muted">Memuat…</p>
        )}
      </>
    );
  }

  const owner = p.ownerId
    ? members.data
      ? (members.data.find((m) => m.userId === p.ownerId)?.name ?? 'Bukan anggota lagi')
      : '—'
    : 'Belum ditentukan';

  const enhanced = isEnhancedTheme(user?.theme);
  const statusList = statuses.data ?? [];
  const currentStatus = statusList.find((s) => s.id === p.statusId);
  const currentCategory = p.categoryId
    ? categories.data?.find((c) => c.id === p.categoryId)
    : undefined;

  const fields: ReadonlyArray<readonly [string, React.ReactNode]> = [
    ['Perusahaan / Klien', p.company || '—'],
    [
      'Status',
      currentStatus ? (
        <StatusBadge
          tone={resolveProjectStatusTone(p.statusId, statusList)}
          enhanced={enhanced}
        >
          {currentStatus.name}
        </StatusBadge>
      ) : (
        '—'
      ),
    ],
    [
      'Kategori',
      currentCategory ? (
        <CategoryBadge
          tone={resolveCategoryTone(currentCategory)}
          enhanced={enhanced}
        >
          {currentCategory.name}
        </CategoryBadge>
      ) : (
        '—'
      ),
    ],
    [
      'Tipe kontrak',
      <CategoryBadge
        key="contract"
        tone={resolveContractTone(p.category)}
        enhanced={enhanced && p.category === 'pro_bono'}
      >
        {PROJECT_CATEGORY_LABEL[p.category]}
      </CategoryBadge>,
    ],
    ['Nilai', formatRupiah(p.value)],
    ['Penanggung jawab', owner],
    ['Dibuat', formatDateTime(p.createdAt)],
    ['Diubah', formatDateTime(p.updatedAt)],
  ];

  return (
    <>
      {backLink}
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">{p.name}</h1>
        <div className="flex gap-2">
          <Button
            disabled={!statuses.data || !user}
            onClick={() => {
              save.reset();
              setEditing(p);
            }}
          >
            Ubah
          </Button>
          {active.role !== 'member' && (
            <Button variant="secondary" onClick={() => setRemoving(true)}>
              Hapus
            </Button>
          )}
        </div>
      </div>

      <dl className="grid gap-4 rounded-lg border border-border bg-surface p-4 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
        <div>
          <dt className="text-sm text-muted">Prospek asal</dt>
          <dd>
            {p.prospectId ? (
              <Link to={`/prospects/${p.prospectId}`} className="text-primary underline">
                Lihat prospek asal
              </Link>
            ) : (
              '—'
            )}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-muted">Deskripsi</dt>
          <dd className="whitespace-pre-wrap break-words">{p.description || '—'}</dd>
        </div>
      </dl>

      <ProjectPaymentsSection projectId={p.id} />

      <InteractionSection entityType="project" entityId={p.id} />

      <ProjectActivityList workspaceId={active.id} projectId={p.id} />

      <Modal wide open={editing !== null} title="Ubah proyek" onClose={() => setEditing(null)}>
        {editing && user && statuses.data && categories.data && (
          <ProjectForm
            key={editing.id}
            workspaceId={active.id}
            userId={user.id}
            statuses={statuses.data}
            categories={categories.data}
            project={editing}
            isSaving={save.isPending}
            error={save.error ? getErrorMessage(save.error) : null}
            onSubmit={(input) => save.mutate({ target: editing, input })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <Modal open={removing} title={`Hapus ${p.name}?`} onClose={() => setRemoving(false)}>
        <p className="mt-2 text-sm text-muted">
          Proyek tidak akan tampil lagi di daftar.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setRemoving(false)}>
            Batal
          </Button>
          <Button
            variant="danger"
            isLoading={remove.isPending}
            onClick={() => remove.mutate()}
          >
            Hapus
          </Button>
        </div>
      </Modal>
    </>
  );
}
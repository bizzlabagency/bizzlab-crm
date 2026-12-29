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
import { notificationsKey } from '@/features/notifications/api';
import {
  projectApi,
  projectByProspectQuery,
  projectsKey,
  projectStatusesQuery,
  type ProjectInput,
} from '@/features/projects/api';
import { ConvertProspectModal } from '@/features/projects/ConvertProspectModal';
import { ActivityList } from '@/features/prospects/ActivityList';
import {
  prospectApi,
  prospectQuery,
  prospectsKey,
  stagesQuery,
  type Prospect,
  type ProspectInput,
} from '@/features/prospects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { ProspectForm } from '@/features/prospects/ProspectForm';
import { membersQuery } from '@/features/workspace/api';
import { useWorkspace } from '@/features/workspace/context';
import { ApiError } from '@/lib/api';
import {
  isEnhancedTheme,
  resolveCategoryTone,
  resolveStageTone,
} from '@/lib/semantic-badges';

export function ProspectDetailPage() {
  const { active } = useWorkspace();
  const { prospectId = '' } = useParams();
  // key: dialog tidak terbawa ke workspace atau prospek lain.
  return <Detail key={`${active.id}:${prospectId}`} prospectId={prospectId} />;
}

function Detail({ prospectId }: { prospectId: string }) {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const search = (location.state as { search?: string } | null)?.search;
  const back = search ? `/prospects?${search}` : '/prospects';

  const { data: user } = useQuery(currentUserQuery);
  const detail = useQuery(prospectQuery(active.id, prospectId));
  const stages = useQuery(stagesQuery(active.id));
  const prospectCategories = useQuery(categoriesQuery(active.id, 'prospect'));
  const projectCategories = useQuery(categoriesQuery(active.id, 'project'));
  const projectStatuses = useQuery(projectStatusesQuery(active.id));
  const linkedProject = useQuery(projectByProspectQuery(active.id, prospectId));
  const members = useQuery(membersQuery(active.id));
  // Salinan saat form dibuka, supaya version yang dikirim sesuai isian.
  const [editing, setEditing] = useState<Prospect | null>(null);
  const [converting, setConverting] = useState(false);
  const [removing, setRemoving] = useState(false);
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: prospectsKey(active.id) }),
      client.invalidateQueries({ queryKey: notificationsKey(active.id) }),
    ]);

  const save = useMutation({
    mutationFn: ({ target, input }: { target: Prospect; input: ProspectInput }) =>
      prospectApi.update(active.id, target.id, { ...input, version: target.version }),
    onSuccess: async () => {
      setEditing(null);
      toast.success('Prospek disimpan');
      await refresh();
    },
    onError: refresh,
  });
  const convert = useMutation({
    mutationFn: (input: ProjectInput) =>
      projectApi.convertFromProspect(active.id, prospectId, input),
    onSuccess: async (created) => {
      setConverting(false);
      toast.success('Prospek dikonversi menjadi proyek');
      await Promise.all([
        client.invalidateQueries({ queryKey: projectsKey(active.id) }),
        refresh(),
      ]);
      await navigate(`/projects/${created.id}`);
    },
    onError: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: projectsKey(active.id) }),
        refresh(),
      ]);
    },
  });
  const remove = useMutation({
    mutationFn: () => prospectApi.remove(active.id, prospectId),
    onSuccess: async () => {
      toast.success('Prospek dihapus');
      await navigate(back, { replace: true });
      client.removeQueries({ queryKey: [...prospectsKey(active.id), prospectId] });
      await refresh();
    },
    onError: (error) => {
      setRemoving(false);
      toast.error(getErrorMessage(error));
    },
  });

  const backLink = (
    <Link to={back} className="text-sm text-primary underline">
      Kembali ke prospek
    </Link>
  );
  const missing = detail.error instanceof ApiError && detail.error.status === 404;

  if (missing) {
    return (
      <>
        {backLink}
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Prospek tidak ditemukan</h1>
        <p className="mt-2 text-muted">
          Prospek sudah dihapus atau bukan bagian dari workspace ini.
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

  const currentStage = stages.data?.find((s) => s.id === p.stageId);
  const currentCategory = p.categoryId
    ? prospectCategories.data?.find((c) => c.id === p.categoryId)
    : undefined;
  const isWon = currentStage?.type === 'won';
  const owner = p.ownerId
    ? members.data
      ? (members.data.find((m) => m.userId === p.ownerId)?.name ?? 'Bukan anggota lagi')
      : '—'
    : 'Belum ditentukan';
  const enhanced = isEnhancedTheme(user?.theme);
  const stageList = stages.data ?? [];
  const fields: ReadonlyArray<readonly [string, React.ReactNode]> = [
    ['Perusahaan', p.company || '—'],
    ['Email', p.email || '—'],
    ['Telepon', p.phone || '—'],
    [
      'Tahap',
      currentStage ? (
        <StatusBadge
          tone={resolveStageTone(p.stageId, stageList)}
          enhanced={enhanced}
        >
          {currentStage.name}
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
    ['Nilai', formatRupiah(p.value)],
    ['Penanggung jawab', owner],
    ['Follow-up', formatDateTime(p.nextFollowUpAt)],
    ['Dibuat', formatDateTime(p.createdAt)],
    ['Diubah', formatDateTime(p.updatedAt)],
  ];

  return (
    <>
      {backLink}
      <div className="my-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">{p.name}</h1>
        <div className="flex flex-wrap gap-2">
          {linkedProject.data ? (
            <Link
              to={`/projects/${linkedProject.data.id}`}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-primary hover:bg-canvas"
            >
              Lihat proyek
            </Link>
          ) : (
            isWon && (
              <Button
                variant="secondary"
                disabled={!projectStatuses.data?.length || !user}
                onClick={() => {
                  convert.reset();
                  setConverting(true);
                }}
              >
                Konversi ke proyek
              </Button>
            )
          )}
          <Button
            disabled={!stages.data || !user}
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
      </dl>

      <InteractionSection entityType="prospect" entityId={p.id} />

      <ActivityList workspaceId={active.id} prospectId={p.id} />

      <Modal wide open={editing !== null} title="Ubah prospek" onClose={() => setEditing(null)}>
        {editing && user && stages.data && prospectCategories.data && (
          <ProspectForm
            workspaceId={active.id}
            userId={user.id}
            stages={stages.data}
            categories={prospectCategories.data}
            prospect={editing}
            isSaving={save.isPending}
            error={save.error ? getErrorMessage(save.error) : null}
            onSubmit={(input) => save.mutate({ target: editing, input })}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      {user && projectStatuses.data && projectCategories.data && (
        <ConvertProspectModal
          open={converting}
          workspaceId={active.id}
          userId={user.id}
          prospect={p}
          prospectCategoryName={currentCategory?.name}
          statuses={projectStatuses.data}
          categories={projectCategories.data}
          isSaving={convert.isPending}
          error={convert.error ? getErrorMessage(convert.error) : null}
          onSubmit={(input) => convert.mutate(input)}
          onClose={() => setConverting(false)}
        />
      )}

      <Modal open={removing} title={`Hapus ${p.name}?`} onClose={() => setRemoving(false)}>
        <p className="mt-2 text-sm text-muted">Prospek tidak akan tampil lagi di daftar.</p>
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
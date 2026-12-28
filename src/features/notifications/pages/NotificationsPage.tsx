import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/toast-store';
import { getErrorMessage } from '@/features/auth/error-message';
import {
  followUpsQuery,
  notificationApi,
  notificationsKey,
  notificationsQuery,
  type FollowUpItem,
  type FollowUpScope,
} from '@/features/notifications/api';
import { prospectsKey } from '@/features/prospects/api';
import { formatDateTime, formatRupiah } from '@/features/prospects/format';
import { reportsKey } from '@/features/reports/api';
import { useWorkspace } from '@/features/workspace/context';

export function NotificationsPage() {
  const { active } = useWorkspace();
  // key: reset filter saat berpindah workspace.
  return <NotificationsContent key={active.id} />;
}

function NotificationsContent() {
  const { active } = useWorkspace();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();

  const tab = params.get('tab') === 'followups' ? 'followups' : 'notifications';
  const unreadOnly = params.get('unread') === '1';
  const page = Math.max(1, Math.trunc(Number(params.get('page'))) || 1);
  const scope: FollowUpScope = params.get('scope') === 'all' ? 'all' : 'mine';

  const notifQuery = useQuery(notificationsQuery(active.id, { unreadOnly, page }));
  const followUpQuery = useQuery(followUpsQuery(active.id, scope));

  const updateParams = (next: Record<string, string | null>) => {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === null || value === '') merged.delete(key);
      else merged.set(key, value);
    }
    setParams(merged, { replace: true });
  };

  const refreshNotifications = () =>
    client.invalidateQueries({ queryKey: notificationsKey(active.id) });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(active.id, id),
    onSuccess: refreshNotifications,
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationApi.markAllRead(active.id),
    onSuccess: async () => {
      toast.success('Semua notifikasi ditandai sudah dibaca');
      await refreshNotifications();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const completeFollowUp = useMutation({
    mutationFn: (item: FollowUpItem) =>
      notificationApi.completeFollowUp(active.id, item.prospectId, item.version),
    onSuccess: async () => {
      toast.success('Follow-up ditandai selesai');
      await Promise.all([
        refreshNotifications(),
        client.invalidateQueries({ queryKey: prospectsKey(active.id) }),
        client.invalidateQueries({ queryKey: reportsKey(active.id) }),
      ]);
    },
    onError: async (error) => {
      toast.error(getErrorMessage(error));
      await refreshNotifications();
    },
  });

  const notifData = notifQuery.data;
  const pages = Math.max(1, Math.ceil((notifData?.total ?? 0) / (notifData?.limit ?? 20)));
  const dueCount = notifData?.dueFollowUpCount ?? 0;

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Notifikasi &amp; Follow-up
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pantau penugasan, pembayaran baru, dan jadwal follow-up prospek.
          </p>
        </div>
        {tab === 'notifications' && (notifData?.unreadCount ?? 0) > 0 && (
          <Button
            variant="secondary"
            isLoading={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            Tandai semua dibaca
          </Button>
        )}
      </div>

      <div role="tablist" className="mb-5 flex gap-2 border-b border-border pb-3">
        <Button
          role="tab"
          aria-selected={tab === 'notifications'}
          variant={tab === 'notifications' ? 'primary' : 'secondary'}
          onClick={() => updateParams({ tab: null, page: null })}
        >
          Notifikasi {notifData ? `(${notifData.unreadCount} belum dibaca)` : ''}
        </Button>
        <Button
          role="tab"
          aria-selected={tab === 'followups'}
          variant={tab === 'followups' ? 'primary' : 'secondary'}
          onClick={() => updateParams({ tab: 'followups', page: null })}
        >
          Jadwal Follow-up {dueCount > 0 ? `(${dueCount} jatuh tempo)` : ''}
        </Button>
      </div>

      {tab === 'notifications' ? (
        <>
          <div className="mb-4 flex items-center gap-2">
            <Button
              variant={!unreadOnly ? 'primary' : 'secondary'}
              onClick={() => updateParams({ unread: null, page: null })}
            >
              Semua
            </Button>
            <Button
              variant={unreadOnly ? 'primary' : 'secondary'}
              onClick={() => updateParams({ unread: '1', page: null })}
            >
              Belum dibaca
            </Button>
          </div>

          {notifQuery.error && (
            <p role="alert" className="mb-4 text-sm text-danger">
              {getErrorMessage(notifQuery.error)}
            </p>
          )}

          <div className="rounded-xl border border-border bg-surface shadow-sm">
            {notifQuery.isPending ? (
              <p className="p-6 text-sm text-muted">Memuat…</p>
            ) : !notifData || notifData.notifications.length === 0 ? (
              <EmptyState
                title={unreadOnly ? 'Tidak ada notifikasi belum dibaca' : 'Belum ada notifikasi'}
                description="Notifikasi penugasan prospek, proyek, dan pembayaran baru akan tampil di sini."
              />
            ) : (
              <ul className="divide-y divide-border">
                {notifData.notifications.map((item) => (
                  <li
                    key={item.id}
                    className={`flex flex-wrap items-start justify-between gap-3 px-4 py-3.5 ${
                      item.readAt ? '' : 'bg-primary-soft/30'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={item.targetPath}
                        onClick={() => {
                          if (!item.readAt) markRead.mutate(item.id);
                        }}
                        className="font-medium text-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                      {item.body && (
                        <p className="mt-0.5 text-sm text-text">{item.body}</p>
                      )}
                      <p className="mt-1 text-xs text-muted">
                        Oleh {item.actorName} · {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    {!item.readAt && (
                      <Button
                        variant="secondary"
                        disabled={markRead.isPending}
                        onClick={() => markRead.mutate(item.id)}
                      >
                        Tandai dibaca
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
            <span>
              {notifData?.total ?? 0} notifikasi. Halaman {page} dari {pages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => updateParams({ page: String(page - 1) })}
              >
                Sebelumnya
              </Button>
              <Button
                variant="secondary"
                disabled={page >= pages}
                onClick={() => updateParams({ page: String(page + 1) })}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-2">
            <Button
              variant={scope === 'mine' ? 'primary' : 'secondary'}
              onClick={() => updateParams({ scope: null })}
            >
              Milik saya
            </Button>
            <Button
              variant={scope === 'all' ? 'primary' : 'secondary'}
              onClick={() => updateParams({ scope: 'all' })}
            >
              Semua anggota
            </Button>
          </div>

          {followUpQuery.error && (
            <p role="alert" className="mb-4 text-sm text-danger">
              {getErrorMessage(followUpQuery.error)}
            </p>
          )}

          {followUpQuery.isPending ? (
            <p className="text-sm text-muted">Memuat jadwal follow-up…</p>
          ) : followUpQuery.data ? (
            <div className="grid gap-5">
              <FollowUpGroup
                title="Terlambat"
                tone="danger"
                items={followUpQuery.data.overdue}
                isCompleting={completeFollowUp.isPending}
                onComplete={(item) => completeFollowUp.mutate(item)}
              />
              <FollowUpGroup
                title="Hari ini"
                tone="primary"
                items={followUpQuery.data.today}
                isCompleting={completeFollowUp.isPending}
                onComplete={(item) => completeFollowUp.mutate(item)}
              />
              <FollowUpGroup
                title="Mendatang"
                tone="muted"
                items={followUpQuery.data.upcoming}
                isCompleting={completeFollowUp.isPending}
                onComplete={(item) => completeFollowUp.mutate(item)}
              />
            </div>
          ) : null}
        </>
      )}
    </>
  );
}

function FollowUpGroup({
  title,
  tone,
  items,
  isCompleting,
  onComplete,
}: {
  title: string;
  tone: 'danger' | 'primary' | 'muted';
  items: readonly FollowUpItem[];
  isCompleting: boolean;
  onComplete: (item: FollowUpItem) => void;
}) {
  const headingColor =
    tone === 'danger'
      ? 'text-danger'
      : tone === 'primary'
        ? 'text-primary'
        : 'text-text';

  return (
    <Card className="p-5 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className={`font-semibold ${headingColor}`}>
          {title} ({items.length})
        </h2>
      </div>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Tidak ada jadwal di kelompok ini.</p>
      ) : (
        <ul className="mt-3 divide-y divide-border text-sm">
          {items.map((item) => (
            <li
              key={item.prospectId}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/prospects/${item.prospectId}`}
                  className="font-medium text-primary hover:underline"
                >
                  {item.name}
                </Link>
                {item.company && (
                  <span className="ml-1.5 text-muted">· {item.company}</span>
                )}
                <p className="mt-0.5 text-xs text-muted">
                  Jadwal: {formatDateTime(item.nextFollowUpAt)} · Tahap: {item.stageName} ·{' '}
                  {formatRupiah(item.value)}
                  {item.ownerName ? ` · PJ: ${item.ownerName}` : ''}
                </p>
              </div>
              <Button
                variant="secondary"
                disabled={isCompleting}
                onClick={() => onComplete(item)}
              >
                Tandai selesai
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
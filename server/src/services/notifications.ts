import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Membership } from '../models/membership.js';
import {
  Notification,
  type NotificationFields,
  type NotificationType,
} from '../models/notification.js';
import { Prospect, type ProspectFields } from '../models/prospect.js';
import { Stage, type StageFields } from '../models/stage.js';
import { User } from '../models/user.js';
import type {
  ListFollowUpsQuery,
  ListNotificationsQuery,
} from '../schemas/notification.js';
import { AppError } from '../utils/app-error.js';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MAX_FOLLOW_UPS = 200;
const MAX_NOTIFICATION_TITLE = 160;
const MAX_NOTIFICATION_BODY = 500;

const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 1)}…`;

type NotificationRecord = NotificationFields & {
  _id: Types.ObjectId;
  createdAt: Date;
};

type OpenStageRow = Pick<StageFields, 'name'> & { _id: Types.ObjectId };
type FollowUpProspectRow = Pick<
  ProspectFields,
  'name' | 'company' | 'stageId' | 'ownerId' | 'nextFollowUpAt' | 'value' | 'version'
> & { _id: Types.ObjectId };

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

function endOfWibDay(now: Date): Date {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  return new Date(
    Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + 1) - WIB_OFFSET_MS,
  );
}

// Dipanggil di dalam transaksi bisnis agar notifikasi konsisten dengan perubahan data.
export async function notifyUser(
  input: {
    workspaceId: string | Types.ObjectId;
    recipientId: string | Types.ObjectId | null | undefined;
    actorId: string | Types.ObjectId | null;
    type: NotificationType;
    title: string;
    body: string;
    targetPath: string;
  },
  session: ClientSession,
): Promise<void> {
  if (!session.inTransaction()) {
    throw new Error('notifyUser harus dipanggil di dalam transaksi');
  }

  const { workspaceId, recipientId, actorId, type, title, body, targetPath } = input;
  if (!recipientId) return;
  if (actorId && String(recipientId) === String(actorId)) return;

  const isMember = await Membership.exists({
    workspaceId,
    userId: recipientId,
  }).session(session);
  if (!isMember) return;

  await Notification.create(
    [
      {
        workspaceId,
        recipientId,
        actorId,
        type,
        title: truncate(title.trim(), MAX_NOTIFICATION_TITLE),
        body: truncate(body.trim(), MAX_NOTIFICATION_BODY),
        targetPath,
      },
    ],
    { session },
  );
}

export async function listFollowUps(
  workspaceId: string,
  userId: string,
  { scope }: ListFollowUpsQuery,
) {
  const now = new Date();
  const endToday = endOfWibDay(now);

  const openStages = await Stage.find({ workspaceId, type: 'open' })
    .select('_id name')
    .lean<OpenStageRow[]>();
  const stageNames = new Map(openStages.map((s) => [s._id.toString(), s.name]));

  if (openStages.length === 0) {
    return {
      overdue: [],
      today: [],
      upcoming: [],
      counts: { overdue: 0, today: 0, upcoming: 0 },
    };
  }

  const filter: Record<string, unknown> = {
    workspaceId,
    deletedAt: null,
    stageId: mongoose.trusted({ $in: openStages.map((s) => s._id) }),
    nextFollowUpAt: mongoose.trusted({ $ne: null }),
    ...(scope === 'mine' ? { ownerId: userId } : {}),
  };

  const prospects = await Prospect.find(filter)
    .sort({ nextFollowUpAt: 1, _id: 1 })
    .limit(MAX_FOLLOW_UPS)
    .select('_id name company stageId ownerId nextFollowUpAt value version')
    .lean<FollowUpProspectRow[]>();

  const ownerIds = [
    ...new Set(prospects.flatMap((p) => (p.ownerId ? [p.ownerId.toString()] : []))),
  ];
  const users =
    ownerIds.length > 0
      ? await User.find({ _id: mongoose.trusted({ $in: ownerIds }) })
          .select('name')
          .lean()
      : [];
  const userNames = new Map(users.map((u) => [String(u._id), u.name]));

  const overdue: Array<Record<string, unknown>> = [];
  const today: Array<Record<string, unknown>> = [];
  const upcoming: Array<Record<string, unknown>> = [];

  for (const p of prospects) {
    if (!p.nextFollowUpAt) continue;
    const dueMs = p.nextFollowUpAt.getTime();
    const status =
      dueMs < now.getTime()
        ? 'overdue'
        : dueMs < endToday.getTime()
          ? 'today'
          : 'upcoming';

    const item = {
      prospectId: p._id.toString(),
      name: p.name,
      company: p.company,
      stageName: stageNames.get(p.stageId.toString()) ?? '—',
      ownerId: p.ownerId?.toString() ?? null,
      ownerName: p.ownerId ? (userNames.get(p.ownerId.toString()) ?? 'Pengguna') : null,
      value: p.value,
      nextFollowUpAt: p.nextFollowUpAt,
      version: p.version,
      status,
    };

    if (status === 'overdue') overdue.push(item);
    else if (status === 'today') today.push(item);
    else upcoming.push(item);
  }

  return {
    overdue,
    today,
    upcoming,
    counts: {
      overdue: overdue.length,
      today: today.length,
      upcoming: upcoming.length,
    },
  };
}

export async function listNotifications(
  workspaceId: string,
  userId: string,
  { unreadOnly, page, limit }: ListNotificationsQuery,
) {
  const baseFilter = { workspaceId, recipientId: userId };
  const listFilter = unreadOnly ? { ...baseFilter, readAt: null } : baseFilter;

  const [items, total, unreadCount, followUps] = await Promise.all([
    Notification.find(listFilter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<NotificationRecord[]>(),
    Notification.countDocuments(listFilter),
    Notification.countDocuments({ ...baseFilter, readAt: null }),
    listFollowUps(workspaceId, userId, { scope: 'mine' }),
  ]);

  const actorIds = [
    ...new Set(items.flatMap((n) => (n.actorId ? [n.actorId.toString()] : []))),
  ];
  const users =
    actorIds.length > 0
      ? await User.find({ _id: mongoose.trusted({ $in: actorIds }) })
          .select('name')
          .lean()
      : [];
  const names = new Map(users.map((u) => [String(u._id), u.name]));

  return {
    notifications: items.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      title: n.title,
      body: n.body,
      targetPath: n.targetPath,
      actorName: n.actorId ? (names.get(n.actorId.toString()) ?? 'Pengguna') : 'Sistem',
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
    total,
    page,
    limit,
    unreadCount,
    dueFollowUpCount: followUps.counts.overdue + followUps.counts.today,
  };
}

export async function markNotificationRead(
  workspaceId: string,
  userId: string,
  notificationId: string,
) {
  if (!/^[a-f0-9]{24}$/i.test(notificationId)) throw notFound();

  const existing = await Notification.findOne({
    _id: notificationId,
    workspaceId,
    recipientId: userId,
  });

  if (!existing) throw notFound();
  if (!existing.readAt) {
    existing.readAt = new Date();
    await existing.save();
  }
}

export async function markAllNotificationsRead(workspaceId: string, userId: string) {
  await Notification.updateMany(
    { workspaceId, recipientId: userId, readAt: null },
    { $set: { readAt: new Date() } },
  );
}
import mongoose, { type ClientSession, type Types } from 'mongoose';

import {
  Interaction,
  type InteractionEntityType,
  type InteractionFields,
} from '../models/interaction.js';
import { Membership, type Role } from '../models/membership.js';
import { Project } from '../models/project.js';
import { Prospect } from '../models/prospect.js';
import { User } from '../models/user.js';
import type {
  CreateInteractionBody,
  ListInteractionsQuery,
} from '../schemas/interaction.js';
import { AppError } from '../utils/app-error.js';
import { diffChanges, recordAudit } from './audit.js';
import { lockWorkspace } from './workspace-lock.js';

const AUDIT_FIELDS = ['type', 'content', 'occurredAt'] as const;

type InteractionRecord = InteractionFields & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

interface Actor {
  workspaceId: string;
  actorId: string;
}

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

const toPublicInteraction = (
  item: InteractionRecord,
  authorName: string,
) => ({
  id: item._id.toString(),
  entityType: item.entityType,
  entityId: item.entityId.toString(),
  type: item.type,
  content: item.content,
  occurredAt: item.occurredAt,
  createdById: item.createdBy.toString(),
  createdByName: authorName,
  createdAt: item.createdAt,
});

async function assertActiveEntity(
  workspaceId: string,
  entityType: InteractionEntityType,
  entityId: string,
  session: ClientSession | null = null,
): Promise<Types.ObjectId> {
  if (!/^[a-f0-9]{24}$/i.test(entityId)) throw notFound();

  const exists =
    entityType === 'prospect'
      ? await Prospect.exists({ _id: entityId, workspaceId, deletedAt: null }).session(session)
      : await Project.exists({ _id: entityId, workspaceId, deletedAt: null }).session(session);

  if (!exists) throw notFound();
  return new mongoose.Types.ObjectId(entityId);
}

async function mutate<T>(
  { workspaceId, actorId }: Actor,
  work: (session: ClientSession, role: Role) => Promise<T>,
): Promise<T> {
  let result!: T;

  await mongoose.connection.transaction(async (session) => {
    await lockWorkspace(workspaceId, session);

    const actor = await Membership.findOne({ workspaceId, userId: actorId }).session(session);
    if (!actor) throw notFound();

    result = await work(session, actor.role);
  });

  return result;
}

export async function listInteractions(
  workspaceId: string,
  entityType: InteractionEntityType,
  entityId: string,
  { page, limit }: ListInteractionsQuery,
) {
  const targetId = await assertActiveEntity(workspaceId, entityType, entityId);
  const filter = {
    workspaceId,
    entityType,
    entityId: targetId,
    deletedAt: null,
  };

  const [items, total] = await Promise.all([
    Interaction.find(filter)
      .sort({ occurredAt: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<InteractionRecord[]>(),
    Interaction.countDocuments(filter),
  ]);

  const userIds = [...new Set(items.map((item) => item.createdBy.toString()))];
  const users =
    userIds.length > 0
      ? await User.find({ _id: mongoose.trusted({ $in: userIds }) })
          .select('name')
          .lean()
      : [];
  const names = new Map(users.map((u) => [String(u._id), u.name]));

  return {
    interactions: items.map((item) =>
      toPublicInteraction(item, names.get(item.createdBy.toString()) ?? 'Pengguna'),
    ),
    total,
    page,
    limit,
  };
}

export function createInteraction(
  input: Actor & {
    entityType: InteractionEntityType;
    entityId: string;
    data: CreateInteractionBody;
  },
) {
  const { workspaceId, actorId, entityType, entityId, data } = input;

  return mutate(input, async (session) => {
    const targetId = await assertActiveEntity(workspaceId, entityType, entityId, session);
    const id = new mongoose.Types.ObjectId();
    const occurredAt = data.occurredAt ?? new Date();

    await Interaction.create(
      [
        {
          _id: id,
          workspaceId,
          entityType,
          entityId: targetId,
          type: data.type,
          content: data.content,
          occurredAt,
          createdBy: actorId,
        },
      ],
      { session },
    );

    const created = await Interaction.findOne({ _id: id, workspaceId })
      .session(session)
      .lean<InteractionRecord>();
    if (!created) throw notFound();

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'interaction.created',
        entityType: 'interaction',
        entityId: id,
        changes: diffChanges(null, created, AUDIT_FIELDS),
        metadata: {
          targetEntityType: entityType,
          targetEntityId: targetId,
        },
      },
      session,
    );

    const author = await User.findById(actorId).select('name').session(session).lean();
    return toPublicInteraction(created, author?.name ?? 'Pengguna');
  });
}

export function deleteInteraction(
  input: Actor & {
    entityType: InteractionEntityType;
    entityId: string;
    interactionId: string;
  },
) {
  const { workspaceId, actorId, entityType, entityId, interactionId } = input;

  return mutate(input, async (session, role) => {
    const targetId = await assertActiveEntity(workspaceId, entityType, entityId, session);
    if (!/^[a-f0-9]{24}$/i.test(interactionId)) throw notFound();

    const before = await Interaction.findOne({
      _id: interactionId,
      workspaceId,
      entityType,
      entityId: targetId,
      deletedAt: null,
    })
      .session(session)
      .lean<InteractionRecord>();

    if (!before) throw notFound();

    if (role === 'member' && before.createdBy.toString() !== actorId) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
    }

    await Interaction.updateOne(
      { _id: before._id, workspaceId },
      { $set: { deletedAt: new Date() }, $inc: { version: 1 } },
      { session },
    );

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'interaction.deleted',
        entityType: 'interaction',
        entityId: before._id,
        changes: diffChanges(before, null, AUDIT_FIELDS),
        metadata: {
          targetEntityType: entityType,
          targetEntityId: targetId,
        },
      },
      session,
    );
  });
}
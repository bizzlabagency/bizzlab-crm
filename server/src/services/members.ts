import mongoose, { type ClientSession } from 'mongoose';

import { Membership, type Role } from '../models/membership.js';
import { Workspace } from '../models/workspace.js';
import type { UserDocument } from '../models/user.js';
import { AppError } from '../utils/app-error.js';

interface MemberAction {
  workspaceId: string;
  actorId: string;
  targetId: string;
}

const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');
const forbidden = () =>
  new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');

export async function listMembers(workspaceId: string) {
  const members = await Membership.find({ workspaceId })
    .sort({ createdAt: 1 })
    .populate<{ userId: UserDocument | null }>('userId');

  return members.flatMap((m) =>
    m.userId
      ? [
          {
            userId: m.userId._id.toString(),
            name: m.userId.name,
            email: m.userId.email,
            role: m.role,
          },
        ]
      : [],
  );
}

// Semua pengecekan dilakukan di dalam transaksi. Menaikkan memberRevision
// membuat dua perubahan bersamaan bentrok, lalu salah satunya diulang
// dengan data terbaru, sehingga Owner terakhir tidak bisa hilang.
async function withMembers(
  { workspaceId, actorId, targetId }: MemberAction,
  work: (
    actorRole: Role,
    targetRole: Role,
    session: ClientSession,
  ) => Promise<void>,
): Promise<void> {
  if (!/^[a-f0-9]{24}$/i.test(targetId)) throw notFound();

  await mongoose.connection.transaction(async (session) => {
    await Workspace.updateOne(
      { _id: workspaceId },
      { $inc: { memberRevision: 1 } },
      { session },
    );

    const actor = await Membership.findOne({
      workspaceId,
      userId: actorId,
    }).session(session);
    if (!actor) throw notFound();

    const target = await Membership.findOne({
      workspaceId,
      userId: targetId,
    }).session(session);
    if (!target) throw notFound();

    await work(actor.role, target.role, session);
  });
}

async function assertNotLastOwner(
  workspaceId: string,
  session: ClientSession,
): Promise<void> {
  const owners = await Membership.countDocuments({
    workspaceId,
    role: 'owner',
  }).session(session);

  if (owners <= 1) {
    throw new AppError(
      409,
      'LAST_OWNER',
      'Workspace harus memiliki minimal satu Owner',
    );
  }
}

export function changeMemberRole(input: MemberAction & { role: Role }) {
  const { workspaceId, targetId, role } = input;

  return withMembers(input, async (actorRole, targetRole, session) => {
    if (actorRole !== 'owner') throw forbidden();
    if (targetRole === role) return;
    if (targetRole === 'owner') await assertNotLastOwner(workspaceId, session);

    await Membership.updateOne(
      { workspaceId, userId: targetId },
      { $set: { role } },
      { session },
    );
  });
}

export function removeMember(input: MemberAction) {
  const { workspaceId, actorId, targetId } = input;

  return withMembers(input, async (actorRole, targetRole, session) => {
    const leaving = actorId === targetId.toLowerCase();
    const allowed =
      leaving ||
      actorRole === 'owner' ||
      (actorRole === 'admin' && targetRole === 'member');

    if (!allowed) throw forbidden();
    if (targetRole === 'owner') await assertNotLastOwner(workspaceId, session);

    await Membership.deleteOne({ workspaceId, userId: targetId }, { session });
  });
}

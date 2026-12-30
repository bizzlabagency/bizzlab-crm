import { createHmac, randomBytes } from 'node:crypto';

import mongoose, { type ClientSession, type Types } from 'mongoose';

import { Invitation, type InviteRole } from '../models/invitation.js';
import { Membership, type Role } from '../models/membership.js';
import { User } from '../models/user.js';
import { Workspace } from '../models/workspace.js';
import { AppError } from '../utils/app-error.js';
import { recordAudit } from './audit.js';
import { assertCanInviteMembers } from './entitlements.js';

const TTL_MS = 7 * 86_400_000;

// Aturan: Owner mengundang Admin/Member, Admin hanya Member.
const canManage = (actor: Role, target: InviteRole): boolean =>
  actor === 'owner' || (actor === 'admin' && target === 'member');

const forbidden = () =>
  new AppError(403, 'FORBIDDEN', 'Anda tidak punya akses');
// Satu pesan untuk semua kegagalan agar tidak membocorkan informasi.
const invalid = () =>
  new AppError(404, 'INVITATION_INVALID', 'Undangan tidak valid');
const alreadyMember = () =>
  new AppError(409, 'ALREADY_MEMBER', 'Sudah menjadi anggota');

const hash = (secret: string, token: string): string =>
  createHmac('sha256', secret).update(`invite:${token}`).digest('hex');

// Mengunci workspace selama transaksi (sama dengan kelola anggota).
const lock = (workspaceId: string | Types.ObjectId, session: ClientSession) =>
  Workspace.updateOne(
    { _id: workspaceId },
    { $inc: { memberRevision: 1 } },
    { session },
  );

const roleOf = async (
  workspaceId: string | Types.ObjectId,
  userId: string | Types.ObjectId,
  session: ClientSession,
): Promise<Role | undefined> =>
  (await Membership.findOne({ workspaceId, userId }).session(session))?.role;

export async function createInvitation(input: {
  secret: string;
  workspaceId: string;
  actorId: string;
  email: string;
  role: InviteRole;
}) {
  const { secret, workspaceId, actorId, email, role } = input;
  const token = randomBytes(32).toString('base64url');
  const id = new mongoose.Types.ObjectId();
  const expiresAt = new Date(Date.now() + TTL_MS);

  await mongoose.connection.transaction(async (session) => {
    await lock(workspaceId, session);

    const actor = await roleOf(workspaceId, actorId, session);
    if (!actor || !canManage(actor, role)) throw forbidden();

    await assertCanInviteMembers(workspaceId, session);

    const user = await User.findOne({ email }).session(session);
    if (user && (await roleOf(workspaceId, user._id, session))) {
      throw alreadyMember();
    }

    // Undangan lama untuk email ini diganti. Admin tidak boleh
    // mengganti undangan Admin yang dibuat Owner.
    const previous = await Invitation.findOne({
      workspaceId,
      email,
      acceptedAt: null,
    }).session(session);

    if (previous) {
      if (!canManage(actor, previous.role)) throw forbidden();
      await Invitation.deleteOne({ _id: previous._id }, { session });
    }

    await Invitation.create(
      [
        {
          _id: id,
          workspaceId,
          email,
          role,
          invitedBy: actorId,
          tokenHash: hash(secret, token),
          expiresAt,
        },
      ],
      { session },
    );

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'invitation.created',
        entityType: 'invitation',
        entityId: id,
        changes: {
          email: { before: null, after: email },
          role: { before: null, after: role },
        },
      },
      session,
    );
  });

  return { id: id.toString(), email, role, expiresAt, token };
}

export async function listInvitations(workspaceId: string) {
  const invitations = await Invitation.find({
    workspaceId,
    acceptedAt: null,
    expiresAt: mongoose.trusted({ $gt: new Date() }),
  }).sort({ createdAt: 1 });

  return invitations.map((i) => ({
    id: i._id.toString(),
    email: i.email,
    role: i.role,
    expiresAt: i.expiresAt,
  }));
}

export async function revokeInvitation(input: {
  workspaceId: string;
  actorId: string;
  invitationId: string;
}) {
  const { workspaceId, actorId, invitationId } = input;
  const notFound = () =>
    new AppError(404, 'NOT_FOUND', 'Resource tidak ditemukan');

  if (!/^[a-f0-9]{24}$/i.test(invitationId)) throw notFound();

  await mongoose.connection.transaction(async (session) => {
    await lock(workspaceId, session);

    const invitation = await Invitation.findOne({
      _id: invitationId,
      workspaceId,
      acceptedAt: null,
    }).session(session);
    if (!invitation) throw notFound();

    const actor = await roleOf(workspaceId, actorId, session);
    if (!actor || !canManage(actor, invitation.role)) throw forbidden();

    await Invitation.deleteOne({ _id: invitation._id }, { session });

    await recordAudit(
      {
        workspaceId,
        actorId,
        action: 'invitation.revoked',
        entityType: 'invitation',
        entityId: invitation._id,
        changes: {
          email: { before: invitation.email, after: null },
          role: { before: invitation.role, after: null },
        },
      },
      session,
    );
  });
}

export async function acceptInvitation(input: {
  secret: string;
  token: string;
  userId: string;
  email: string;
}) {
  const { secret, token, userId, email } = input;
  let workspaceId = '';

  await mongoose.connection.transaction(async (session) => {
    const invitation = await Invitation.findOne({
      tokenHash: hash(secret, token),
      acceptedAt: null,
      expiresAt: mongoose.trusted({ $gt: new Date() }),
    }).session(session);

    if (!invitation || invitation.email !== email.toLowerCase()) {
      throw invalid();
    }

    await lock(invitation.workspaceId, session);

    await assertCanInviteMembers(invitation.workspaceId, session);

    // Pengundang harus masih berwenang saat undangan diterima.
    const inviter = await roleOf(
      invitation.workspaceId,
      invitation.invitedBy,
      session,
    );
    if (!inviter || !canManage(inviter, invitation.role)) throw invalid();

    if (await roleOf(invitation.workspaceId, userId, session)) {
      throw alreadyMember();
    }

    await Membership.create(
      [{ workspaceId: invitation.workspaceId, userId, role: invitation.role }],
      { session },
    );
    await Invitation.updateOne(
      { _id: invitation._id },
      { $set: { acceptedAt: new Date() } },
      { session },
    );

    await recordAudit(
      {
        workspaceId: invitation.workspaceId,
        actorId: userId,
        action: 'invitation.accepted',
        entityType: 'invitation',
        entityId: invitation._id,
        changes: {
          role: { before: null, after: invitation.role },
        },
        metadata: { invitedBy: invitation.invitedBy },
      },
      session,
    );

    workspaceId = invitation.workspaceId.toString();
  });

  return { workspaceId };
}

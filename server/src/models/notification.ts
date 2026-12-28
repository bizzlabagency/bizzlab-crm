import mongoose, { type Types } from 'mongoose';

export const NOTIFICATION_TYPES = [
  'prospect.assigned',
  'project.assigned',
  'payment.recorded',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationFields {
  workspaceId: Types.ObjectId;
  recipientId: Types.ObjectId;
  actorId: Types.ObjectId | null;
  type: NotificationType;
  title: string;
  body: string;
  targetPath: string;
  readAt: Date | null;
}

const ObjectId = mongoose.Schema.Types.ObjectId;

const notificationSchema = new mongoose.Schema<NotificationFields>(
  {
    workspaceId: { type: ObjectId, ref: 'Workspace', required: true },
    recipientId: { type: ObjectId, ref: 'User', required: true },
    actorId: { type: ObjectId, ref: 'User', default: null },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, default: '', trim: true, maxlength: 500 },
    targetPath: { type: String, required: true, trim: true, maxlength: 200 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ workspaceId: 1, recipientId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ workspaceId: 1, recipientId: 1, createdAt: -1 });

export const Notification = mongoose.model<NotificationFields>(
  'Notification',
  notificationSchema,
);
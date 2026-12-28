import mongoose, { type Types } from 'mongoose';

export const INTERACTION_ENTITY_TYPES = ['prospect', 'project'] as const;
export type InteractionEntityType = (typeof INTERACTION_ENTITY_TYPES)[number];

export const INTERACTION_TYPES = ['note', 'call', 'meeting', 'email'] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

export interface InteractionFields {
  workspaceId: Types.ObjectId;
  entityType: InteractionEntityType;
  entityId: Types.ObjectId;
  type: InteractionType;
  content: string;
  occurredAt: Date;
  version: number;
  createdBy: Types.ObjectId;
  deletedAt: Date | null;
}

const ObjectId = mongoose.Schema.Types.ObjectId;

const interactionSchema = new mongoose.Schema<InteractionFields>(
  {
    workspaceId: { type: ObjectId, ref: 'Workspace', required: true },
    entityType: {
      type: String,
      enum: INTERACTION_ENTITY_TYPES,
      required: true,
    },
    entityId: { type: ObjectId, required: true },
    type: {
      type: String,
      enum: INTERACTION_TYPES,
      default: 'note',
      required: true,
    },
    content: { type: String, required: true, trim: true, maxlength: 2000 },
    occurredAt: { type: Date, required: true },
    version: { type: Number, default: 0 },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

interactionSchema.index({
  workspaceId: 1,
  entityType: 1,
  entityId: 1,
  deletedAt: 1,
  occurredAt: -1,
});

export const Interaction = mongoose.model<InteractionFields>(
  'Interaction',
  interactionSchema,
);
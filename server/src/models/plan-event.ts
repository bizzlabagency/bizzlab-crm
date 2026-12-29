import mongoose, { type HydratedDocument, type Types } from 'mongoose';

import { USER_PLANS, type UserPlan } from '../config/plans.js';

export const PLAN_EVENT_SOURCES = [
  'manual_cli',
  'payment_gateway',
  'system',
] as const;

export type PlanEventSource = (typeof PLAN_EVENT_SOURCES)[number];

export interface PlanEventFields {
  userId: Types.ObjectId;
  previousPlan: UserPlan;
  nextPlan: UserPlan;
  previousExpiresAt: Date | null;
  nextExpiresAt: Date | null;
  source: PlanEventSource;
  note: string;
  actorLabel: string;
}

export type PlanEventDocument = HydratedDocument<PlanEventFields> & {
  createdAt: Date;
  updatedAt: Date;
};

const planEventSchema = new mongoose.Schema<PlanEventFields>(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    previousPlan: {
      type: String,
      enum: USER_PLANS,
      required: true,
    },
    nextPlan: {
      type: String,
      enum: USER_PLANS,
      required: true,
    },
    previousExpiresAt: {
      type: Date,
      default: null,
    },
    nextExpiresAt: {
      type: Date,
      default: null,
    },
    source: {
      type: String,
      enum: PLAN_EVENT_SOURCES,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    actorLabel: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'system',
    },
  },
  {
    timestamps: true,
  },
);

planEventSchema.index({ userId: 1, createdAt: -1 });

export const PlanEvent = mongoose.model<PlanEventFields>(
  'PlanEvent',
  planEventSchema,
);

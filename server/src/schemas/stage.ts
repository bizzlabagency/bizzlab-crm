import { z } from 'zod';

import { STAGE_TYPES } from '../models/stage.js';
import { MAX_STAGES } from '../services/stages.js';

const id = z.string().regex(/^[a-f0-9]{24}$/, 'ID tidak valid');
const name = z.string().trim().min(1).max(50);

export const createStageBody = z.strictObject({
  name,
  type: z.enum(STAGE_TYPES),
});
export type CreateStageBody = z.infer<typeof createStageBody>;

// type sengaja tidak bisa diubah: akan mengubah arti riwayat prospek.
export const updateStageBody = z.strictObject({ name });
export type UpdateStageBody = z.infer<typeof updateStageBody>;

export const reorderStagesBody = z.strictObject({
  stageIds: z.array(id).min(1).max(MAX_STAGES),
});
export type ReorderStagesBody = z.infer<typeof reorderStagesBody>;

export const deleteStageQuery = z.strictObject({ moveTo: id.optional() });
export type DeleteStageQuery = z.infer<typeof deleteStageQuery>;

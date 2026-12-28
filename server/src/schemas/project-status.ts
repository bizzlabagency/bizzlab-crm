import { z } from 'zod';

import { PROJECT_STATUS_TYPES } from '../models/project-status.js';
import { MAX_PROJECT_STATUSES } from '../services/project-statuses.js';

const id = z.string().regex(/^[a-f0-9]{24}$/, 'ID tidak valid');
const name = z.string().trim().min(1).max(50);

export const createProjectStatusBody = z.strictObject({
  name,
  type: z.enum(PROJECT_STATUS_TYPES),
});
export type CreateProjectStatusBody = z.infer<typeof createProjectStatusBody>;

// type sengaja tidak bisa diubah: akan mengubah arti riwayat proyek.
export const updateProjectStatusBody = z.strictObject({ name });
export type UpdateProjectStatusBody = z.infer<typeof updateProjectStatusBody>;

export const reorderProjectStatusesBody = z.strictObject({
  statusIds: z.array(id).min(1).max(MAX_PROJECT_STATUSES),
});
export type ReorderProjectStatusesBody = z.infer<typeof reorderProjectStatusesBody>;

export const deleteProjectStatusQuery = z.strictObject({ moveTo: id.optional() });
export type DeleteProjectStatusQuery = z.infer<typeof deleteProjectStatusQuery>;
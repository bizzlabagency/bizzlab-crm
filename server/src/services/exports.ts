import mongoose from 'mongoose';

import { Category } from '../models/category.js';
import { ProjectStatus } from '../models/project-status.js';
import { Stage } from '../models/stage.js';
import { User } from '../models/user.js';
import type { ListWorkspacePaymentsQuery } from '../schemas/payment.js';
import type { ListProjectsQuery } from '../schemas/project.js';
import type { ListProspectsQuery } from '../schemas/prospect.js';
import { buildCsv } from '../utils/csv.js';
import { listWorkspacePayments } from './payments.js';
import { listProjects } from './projects.js';
import { listProspects } from './prospects.js';

const MAX_EXPORT_ROWS = 5_000;

const CONTRACT_LABEL: Record<string, string> = {
  regular: 'Reguler',
  pro_bono: 'Pro Bono',
};

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  n_a: 'N/A',
  unpaid: 'Belum dibayar',
  partial: 'Sebagian',
  paid: 'Lunas',
};

const formatDate = (value: Date | string | null | undefined): string => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

async function loadUserNames(ids: readonly (string | null)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (unique.length === 0) return new Map();

  const users = await User.find({ _id: mongoose.trusted({ $in: unique }) })
    .select('name')
    .lean();
  return new Map(users.map((u) => [String(u._id), u.name]));
}

export interface CsvExportResult {
  csv: string;
  rowCount: number;
}

export async function exportProspectsCsv(
  workspaceId: string,
  query: Omit<ListProspectsQuery, 'page' | 'limit'>,
): Promise<CsvExportResult> {
  const [{ prospects }, stages, categories] = await Promise.all([
    listProspects(workspaceId, { ...query, page: 1, limit: MAX_EXPORT_ROWS }),
    Stage.find({ workspaceId }).select('_id name').lean(),
    Category.find({ workspaceId, scope: 'prospect' }).select('_id name').lean(),
  ]);

  const stageNames = new Map(stages.map((s) => [String(s._id), s.name]));
  const categoryNames = new Map(categories.map((c) => [String(c._id), c.name]));
  const userNames = await loadUserNames(prospects.map((p) => p.ownerId));

  const headers = [
    'Nama',
    'Perusahaan',
    'Email',
    'Telepon',
    'Tahap',
    'Kategori',
    'Nilai (IDR)',
    'Penanggung Jawab',
    'Follow-up',
    'Dibuat',
    'Diubah',
  ];

  const rows = prospects.map((p) => [
    p.name,
    p.company,
    p.email,
    p.phone,
    stageNames.get(p.stageId) ?? '',
    (p.categoryId && categoryNames.get(p.categoryId)) || '',
    p.value,
    (p.ownerId && userNames.get(p.ownerId)) || '',
    formatDate(p.nextFollowUpAt),
    formatDate(p.createdAt),
    formatDate(p.updatedAt),
  ]);

  return { csv: buildCsv(headers, rows), rowCount: rows.length };
}

export async function exportProjectsCsv(
  workspaceId: string,
  query: Omit<ListProjectsQuery, 'page' | 'limit'>,
): Promise<CsvExportResult> {
  const [{ projects }, statuses, categories] = await Promise.all([
    listProjects(workspaceId, { ...query, page: 1, limit: MAX_EXPORT_ROWS }),
    ProjectStatus.find({ workspaceId }).select('_id name').lean(),
    Category.find({ workspaceId, scope: 'project' }).select('_id name').lean(),
  ]);

  const statusNames = new Map(statuses.map((s) => [String(s._id), s.name]));
  const categoryNames = new Map(categories.map((c) => [String(c._id), c.name]));
  const userNames = await loadUserNames(projects.map((p) => p.ownerId));

  const headers = [
    'Nama Proyek',
    'Perusahaan',
    'Status',
    'Kategori',
    'Tipe Kontrak',
    'Nilai (IDR)',
    'Penanggung Jawab',
    'Dari Prospek',
    'Deskripsi',
    'Dibuat',
    'Diubah',
  ];

  const rows = projects.map((p) => [
    p.name,
    p.company,
    statusNames.get(p.statusId) ?? '',
    (p.categoryId && categoryNames.get(p.categoryId)) || '',
    CONTRACT_LABEL[p.category] ?? p.category,
    p.value,
    (p.ownerId && userNames.get(p.ownerId)) || '',
    p.prospectId ? 'Ya' : 'Tidak',
    p.description,
    formatDate(p.createdAt),
    formatDate(p.updatedAt),
  ]);

  return { csv: buildCsv(headers, rows), rowCount: rows.length };
}

export async function exportPaymentsCsv(
  workspaceId: string,
  query: Omit<ListWorkspacePaymentsQuery, 'page' | 'limit'>,
): Promise<CsvExportResult> {
  const { items } = await listWorkspacePayments(workspaceId, {
    ...query,
    page: 1,
    limit: MAX_EXPORT_ROWS,
  });

  const headers = [
    'Proyek',
    'Perusahaan',
    'Tipe Kontrak',
    'Status Pembayaran',
    'Nilai Proyek (IDR)',
    'Total Dibayar (IDR)',
    'Sisa Tagihan (IDR)',
    'Jumlah Transaksi',
    'Pembayaran Terakhir',
  ];

  const rows = items.map((item) => [
    item.projectName,
    item.company,
    CONTRACT_LABEL[item.category] ?? item.category,
    PAYMENT_STATUS_LABEL[item.paymentStatus] ?? item.paymentStatus,
    item.value,
    item.totalPaid,
    item.outstandingBalance,
    item.paymentCount,
    formatDate(item.lastPaidAt),
  ]);

  return { csv: buildCsv(headers, rows), rowCount: rows.length };
}

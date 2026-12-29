import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api';

export const roleSchema = z.enum(['owner', 'admin', 'member']);
export type Role = z.infer<typeof roleSchema>;
export const roleLabel: Record<Role, string> = { owner: 'Owner', admin: 'Admin', member: 'Member' };

const workspace = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  role: roleSchema,
  plan: z.enum(['free', 'pro']).default('free'),
  isBillingOwner: z.boolean().default(true),
});
const member = z.object({ userId: z.string(), name: z.string(), email: z.string(), role: roleSchema });
const invitation = z.object({ id: z.string(), email: z.string(), role: roleSchema, expiresAt: z.string() });
export type Workspace = z.infer<typeof workspace>;
export type Member = z.infer<typeof member>;

const path = (id: string) => `/workspaces/${id}`;

export const workspacesQuery = queryOptions({
  queryKey: ['workspaces'],
  queryFn: async ({ signal }) =>
    (await api.request('/workspaces', { signal, schema: z.object({ workspaces: z.array(workspace) }) })).workspaces,
});

export const membersQuery = (id: string) =>
  queryOptions({
    queryKey: ['workspaces', id, 'members'],
    queryFn: async ({ signal }) =>
      (await api.request(`${path(id)}/members`, { signal, schema: z.object({ members: z.array(member) }) })).members,
  });

export const invitationsQuery = (id: string) =>
  queryOptions({
    queryKey: ['workspaces', id, 'invitations'],
    queryFn: async ({ signal }) =>
      (await api.request(`${path(id)}/invitations`, { signal, schema: z.object({ invitations: z.array(invitation) }) })).invitations,
  });

export const workspaceApi = {
  create: async (name: string) =>
    (await api.request('/workspaces', { method: 'POST', body: { name }, schema: z.object({ workspace }) })).workspace,
  rename: async (id: string, name: string) =>
    (await api.request(path(id), { method: 'PATCH', body: { name }, schema: z.object({ workspace }) })).workspace,
  setRole: (id: string, userId: string, role: Role) =>
    api.request(`${path(id)}/members/${userId}`, { method: 'PATCH', body: { role } }),
  removeMember: (id: string, userId: string) =>
    api.request(`${path(id)}/members/${userId}`, { method: 'DELETE' }),
  invite: (id: string, email: string, role: Role) =>
    api.request(`${path(id)}/invitations`, {
      method: 'POST',
      body: { email, role },
      schema: z.object({ link: z.string(), emailSent: z.boolean().optional() }),
    }),
  revoke: (id: string, invitationId: string) =>
    api.request(`${path(id)}/invitations/${invitationId}`, { method: 'DELETE' }),
  accept: (token: string) =>
    api.request('/invitations/accept', { method: 'POST', body: { token }, schema: z.object({ workspaceId: z.string() }) }),
};

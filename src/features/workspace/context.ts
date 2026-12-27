import { createContext, useContext } from 'react';

import type { Workspace } from '@/features/workspace/api';

export const WorkspaceContext = createContext<{
  workspaces: Workspace[];
  active: Workspace;
  select: (id: string) => void;
} | null>(null);

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useWorkspace dipakai di luar WorkspaceGate');
  return value;
}

import { useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useWorkspace } from '@/features/workspace/context';
import { CreateWorkspaceForm } from '@/features/workspace/CreateWorkspaceForm';

export function WorkspaceSwitcher() {
  const { workspaces, active, select } = useWorkspace();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const open = (id: string) => {
    select(id);
    setCreating(false);
    void navigate('/');
  };

  return (
    <>
      <select
        aria-label="Workspace aktif"
        value={active.id}
        onChange={(e) => (e.target.value === 'new' ? setCreating(true) : open(e.target.value))}
        className="h-11 min-w-0 max-w-56 rounded-lg border border-border bg-surface px-3 text-sm font-medium"
      >
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>{w.name}</option>
        ))}
        <option value="new">+ Workspace baru</option>
      </select>
      <Modal open={creating} title="Workspace baru" onClose={() => setCreating(false)}>
        {creating && <CreateWorkspaceForm onCreated={open} />}
        <Button variant="secondary" className="mt-2 w-full" onClick={() => setCreating(false)}>Batal</Button>
      </Modal>
    </>
  );
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { describeError } from '@/lib/errors';
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import { observeEntries } from '@/services/firestore/entries';
import { updateUserProfile } from '@/services/firestore/users';
import { observeInvites, observeWorkspaces } from '@/services/firestore/workspaces';
import { sortEntriesDescending } from '@/utils/groupEntries';
import { useAuth } from './AuthProvider';

export type LoadStatus = 'loading' | 'ready' | 'error';

interface WorkspacesContextValue {
  workspaces: Workspace[];
  invites: Workspace[];
  status: LoadStatus;
  error: string | null;
  active: Workspace | null;
  entries: Entry[];
  entriesStatus: LoadStatus;
  entriesError: string | null;
  selectWorkspace: (id: string) => void;
}

const WorkspacesContext = createContext<WorkspacesContextValue>({
  workspaces: [],
  invites: [],
  status: 'loading',
  error: null,
  active: null,
  entries: [],
  entriesStatus: 'loading',
  entriesError: null,
  selectWorkspace: () => {},
});

export function WorkspacesProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [invites, setInvites] = useState<Workspace[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entriesStatus, setEntriesStatus] = useState<LoadStatus>('loading');
  const [entriesError, setEntriesError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setWorkspaces([]);
      setInvites([]);
      setSelectedId(null);
      setStatus('loading');
      return;
    }
    setStatus('loading');
    setError(null);
    return observeWorkspaces(
      user.uid,
      next => {
        setWorkspaces(next);
        setStatus('ready');
      },
      err => {
        setError(describeError(err));
        setStatus('error');
      },
    );
  }, [user]);

  const email = user?.email ?? null;
  useEffect(() => {
    if (!email) {
      setInvites([]);
      return;
    }
    return observeInvites(email, setInvites, () => setInvites([]));
  }, [email]);

  const active = useMemo(() => {
    return (
      workspaces.find(workspace => workspace.id === selectedId) ??
      workspaces.find(workspace => workspace.id === profile?.lastWorkspaceId) ??
      workspaces[0] ??
      null
    );
  }, [workspaces, selectedId, profile?.lastWorkspaceId]);

  const activeId = active?.id ?? null;
  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!activeId || !uid || profile?.lastWorkspaceId === activeId) {
      return;
    }
    updateUserProfile(uid, { lastWorkspaceId: activeId }).catch(() => {});
  }, [activeId, uid, profile?.lastWorkspaceId]);

  useEffect(() => {
    if (!activeId) {
      setEntries([]);
      setEntriesStatus('loading');
      setEntriesError(null);
      return;
    }
    setEntriesStatus('loading');
    setEntriesError(null);
    return observeEntries(
      activeId,
      next => {
        setEntries(sortEntriesDescending(next));
        setEntriesStatus('ready');
      },
      err => {
        setEntriesError(describeError(err));
        setEntriesStatus('error');
      },
    );
  }, [activeId]);

  const selectWorkspace = useCallback((id: string) => setSelectedId(id), []);

  return (
    <WorkspacesContext.Provider
      value={{
        workspaces,
        invites,
        status,
        error,
        active,
        entries,
        entriesStatus,
        entriesError,
        selectWorkspace,
      }}
    >
      {children}
    </WorkspacesContext.Provider>
  );
}

export function useWorkspaces(): WorkspacesContextValue {
  return useContext(WorkspacesContext);
}

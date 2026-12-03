import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';
import { describeError, getErrorCode } from '@/lib/errors';
import { useRetryingSubscription } from '@/lib/useRetryingSubscription';
import type { Workspace } from '@/models/workspace';
import { updateUserProfile } from '@/services/firestore/users';
import { observeInvites, observeWorkspaces } from '@/services/firestore/workspaces';
import { useAuth } from './AuthProvider';

export type LoadStatus = 'loading' | 'ready' | 'error';

interface WorkspacesContextValue {
  workspaces: Workspace[];
  invites: Workspace[];
  status: LoadStatus;
  error: string | null;
  active: Workspace | null;
  resolving: boolean;
  selectWorkspace: (id: string) => void;
  retryWorkspaces: () => void;
}

const WorkspacesContext = createContext<WorkspacesContextValue>({
  workspaces: [],
  invites: [],
  status: 'loading',
  error: null,
  active: null,
  resolving: true,
  selectWorkspace: () => {},
  retryWorkspaces: () => {},
});

function reportListenerError(name: string, error: unknown): void {
  console.warn(`[firestore] ${name} listener failed: ${getErrorCode(error) ?? 'unknown'}`);
}

function bump(value: number): number {
  return value + 1;
}

export function WorkspacesProvider({ children }: { children: ReactNode }) {
  const { user, profile, profileStatus } = useAuth();
  const uid = user?.uid ?? null;
  const email = user?.email ?? null;
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [invites, setInvites] = useState<Workspace[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [workspacesRetry, retryWorkspaces] = useReducer(bump, 0);

  useEffect(() => {
    if (uid) {
      return;
    }
    setWorkspaces([]);
    setInvites([]);
    setSelectedId(null);
    setStatus('loading');
    setError(null);
  }, [uid]);

  useEffect(() => {
    if (!email) {
      setInvites([]);
      return;
    }
    return observeInvites(email, setInvites, () => setInvites([]));
  }, [email]);

  const subscribeWorkspaces = useCallback(
    (onNext: (next: Workspace[]) => void, onError: (err: unknown) => void) => {
      if (!uid) {
        throw new Error('Subscribed to workspaces without a signed-in user.');
      }
      return observeWorkspaces(uid, onNext, onError);
    },
    [uid],
  );

  const handleWorkspacesNext = useCallback((next: Workspace[]) => {
    setWorkspaces(next);
    setError(null);
    setStatus('ready');
  }, []);

  const handleWorkspacesError = useCallback((err: unknown) => {
    reportListenerError('workspaces', err);
    setError(describeError(err));
    setStatus('error');
  }, []);

  const handleWorkspacesRetry = useCallback(() => {
    setError(null);
    setStatus('loading');
  }, []);

  useRetryingSubscription<Workspace[]>({
    enabled: !!uid,
    retryToken: workspacesRetry,
    subscribe: subscribeWorkspaces,
    onNext: handleWorkspacesNext,
    onError: handleWorkspacesError,
    onRetry: handleWorkspacesRetry,
  });

  const active = useMemo(() => {
    const picked = selectedId ? workspaces.find(workspace => workspace.id === selectedId) : undefined;
    if (picked) {
      return picked;
    }
    const rememberedId = profile?.lastWorkspaceId;
    const remembered = rememberedId
      ? workspaces.find(workspace => workspace.id === rememberedId)
      : undefined;
    if (remembered) {
      return remembered;
    }
    if (profileStatus === 'loading') {
      return null;
    }
    return workspaces[0] ?? null;
  }, [workspaces, selectedId, profile?.lastWorkspaceId, profileStatus]);

  const activeId = active?.id ?? null;
  const resolving = !active && (status === 'loading' || profileStatus === 'loading');

  useEffect(() => {
    if (!activeId || !uid || !profile || profile.lastWorkspaceId === activeId) {
      return;
    }
    updateUserProfile(uid, { lastWorkspaceId: activeId });
  }, [activeId, uid, profile]);

  const selectWorkspace = useCallback((id: string) => setSelectedId(id), []);

  return (
    <WorkspacesContext.Provider
      value={{
        workspaces,
        invites,
        status,
        error,
        active,
        resolving,
        selectWorkspace,
        retryWorkspaces,
      }}
    >
      {children}
    </WorkspacesContext.Provider>
  );
}

export function useWorkspaces(): WorkspacesContextValue {
  return useContext(WorkspacesContext);
}

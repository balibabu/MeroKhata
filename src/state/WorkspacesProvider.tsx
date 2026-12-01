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
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import { currentUser } from '@/services/auth';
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
  retryWorkspaces: () => void;
  retryEntries: () => void;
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
  retryWorkspaces: () => {},
  retryEntries: () => {},
});

function reportListenerError(name: string, error: unknown): void {
  console.warn(`[firestore] ${name} listener failed: ${getErrorCode(error) ?? 'unknown'}`);
}

function bump(value: number): number {
  return value + 1;
}

export function WorkspacesProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? null;
  const email = user?.email ?? null;
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [invites, setInvites] = useState<Workspace[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entriesStatus, setEntriesStatus] = useState<LoadStatus>('loading');
  const [entriesError, setEntriesError] = useState<string | null>(null);
  const [workspacesRetry, retryWorkspaces] = useReducer(bump, 0);
  const [entriesRetry, retryEntries] = useReducer(bump, 0);

  useEffect(() => {
    if (uid) {
      return;
    }
    setWorkspaces([]);
    setInvites([]);
    setEntries([]);
    setSelectedId(null);
    setStatus('loading');
    setError(null);
    setEntriesStatus('loading');
    setEntriesError(null);
  }, [uid]);

  useEffect(() => {
    if (!email) {
      setInvites([]);
      return;
    }
    return observeInvites(email, setInvites, () => setInvites([]));
  }, [email]);

  const prepareAuth = useCallback(() => currentUser()?.getIdToken() ?? Promise.resolve(), []);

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
    prepare: prepareAuth,
    subscribe: subscribeWorkspaces,
    onNext: handleWorkspacesNext,
    onError: handleWorkspacesError,
    onRetry: handleWorkspacesRetry,
  });

  const active = useMemo(() => {
    return (
      workspaces.find(workspace => workspace.id === selectedId) ??
      workspaces.find(workspace => workspace.id === profile?.lastWorkspaceId) ??
      workspaces[0] ??
      null
    );
  }, [workspaces, selectedId, profile?.lastWorkspaceId]);

  const activeId = active?.id ?? null;

  useEffect(() => {
    if (!activeId || !uid || profile?.lastWorkspaceId === activeId) {
      return;
    }
    updateUserProfile(uid, { lastWorkspaceId: activeId }).catch(() => {});
  }, [activeId, uid, profile?.lastWorkspaceId]);

  const subscribeEntries = useCallback(
    (onNext: (next: Entry[]) => void, onError: (err: unknown) => void) => {
      if (!activeId) {
        throw new Error('Subscribed to entries without an active workspace.');
      }
      return observeEntries(activeId, onNext, onError);
    },
    [activeId],
  );

  const handleEntriesNext = useCallback((next: Entry[]) => {
    setEntries(sortEntriesDescending(next));
    setEntriesStatus('ready');
  }, []);

  const handleEntriesError = useCallback((err: unknown) => {
    reportListenerError('entries', err);
    setEntriesError(describeError(err));
    setEntriesStatus('error');
  }, []);

  const handleEntriesRetry = useCallback(() => {
    setEntriesStatus('loading');
    setEntriesError(null);
  }, []);

  useRetryingSubscription<Entry[]>({
    enabled: !!activeId && !!uid,
    retryToken: entriesRetry,
    prepare: prepareAuth,
    subscribe: subscribeEntries,
    onNext: handleEntriesNext,
    onError: handleEntriesError,
    onRetry: handleEntriesRetry,
  });

  const selectWorkspace = useCallback((id: string) => setSelectedId(id), []);

  useEffect(() => {
    if (activeId) {
      return;
    }
    setEntries([]);
    setEntriesStatus('loading');
    setEntriesError(null);
  }, [activeId]);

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
        retryWorkspaces,
        retryEntries,
      }}
    >
      {children}
    </WorkspacesContext.Provider>
  );
}

export function useWorkspaces(): WorkspacesContextValue {
  return useContext(WorkspacesContext);
}

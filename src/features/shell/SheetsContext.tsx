import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { Keyboard } from 'react-native';
import type { Entry } from '@/models/entry';
import type { Workspace } from '@/models/workspace';
import type { DateRange } from '@/utils/dateRange';
import { useSheetRegistry } from '@/components/ui/SheetRegistry';

export type SheetState =
  | { kind: 'idle' }
  | { kind: 'entry'; entry: Entry | null }
  | { kind: 'actions'; entry: Entry }
  | { kind: 'workspaceMenu'; workspace: Workspace }
  | { kind: 'members'; workspace: Workspace };

export interface DatePickRequest {
  current: Date;
  onPick: (date: Date) => void;
}

export interface DateFilterRequest {
  range: DateRange | null;
  onChange: (range: DateRange | null) => void;
}

export interface PinSetupRequest {
  current: Date;
  onComplete: (pin: string) => void;
}

export interface SheetsContextValue {
  state: SheetState;
  session: number;
  datePick: DatePickRequest | null;
  dateFilter: DateFilterRequest | null;
  pinSetup: PinSetupRequest | null;
  openCreateEntry: () => void;
  openEditEntry: (entry: Entry) => void;
  openEntryActions: (entry: Entry) => void;
  openCreateWorkspace: () => void;
  openWorkspaceMenu: (workspace: Workspace) => void;
  openMembers: (workspace: Workspace) => void;
  openEditProfile: () => void;
  openAiKey: () => void;
  pickDate: (current: Date, onPick: (date: Date) => void) => void;
  openDateFilter: (range: DateRange | null, onChange: (range: DateRange | null) => void) => void;
  openSetPin: (onComplete: (pin: string) => void) => void;
}

const SheetsContext = createContext<SheetsContextValue | null>(null);

export const SHEET_NAMES = {
  entry: 'entry',
  actions: 'entryActions',
  date: 'datePicker',
  dateFilter: 'dateFilter',
  createWorkspace: 'createWorkspace',
  workspaceMenu: 'workspaceMenu',
  members: 'members',
  editProfile: 'editProfile',
  aiKey: 'aiKey',
  setPin: 'setPin',
} as const;

export function SheetsProvider({ children }: { children: ReactNode }) {
  const { present: presentSheet } = useSheetRegistry();
  const [state, setState] = useState<SheetState>({ kind: 'idle' });
  const [session, setSession] = useState(0);
  const [datePick, setDatePick] = useState<DatePickRequest | null>(null);
  const [dateFilter, setDateFilter] = useState<DateFilterRequest | null>(null);
  const [pinSetup, setPinSetup] = useState<PinSetupRequest | null>(null);
  const bumpSession = useCallback(() => setSession(value => value + 1), []);

  const openCreateEntry = useCallback(() => {
    setState({ kind: 'entry', entry: null });
    bumpSession();
    presentSheet(SHEET_NAMES.entry);
  }, [presentSheet, bumpSession]);

  const openEditEntry = useCallback(
    (entry: Entry) => {
      setState({ kind: 'entry', entry });
      bumpSession();
      presentSheet(SHEET_NAMES.entry);
    },
    [presentSheet, bumpSession],
  );

  const openEntryActions = useCallback(
    (entry: Entry) => {
      setState({ kind: 'actions', entry });
      presentSheet(SHEET_NAMES.actions);
    },
    [presentSheet],
  );

  const openCreateWorkspace = useCallback(() => {
    presentSheet(SHEET_NAMES.createWorkspace);
  }, [presentSheet]);

  const openWorkspaceMenu = useCallback(
    (workspace: Workspace) => {
      setState({ kind: 'workspaceMenu', workspace });
      presentSheet(SHEET_NAMES.workspaceMenu);
    },
    [presentSheet],
  );

  const openMembers = useCallback(
    (workspace: Workspace) => {
      setState({ kind: 'members', workspace });
      presentSheet(SHEET_NAMES.members);
    },
    [presentSheet],
  );

  const openEditProfile = useCallback(() => {
    presentSheet(SHEET_NAMES.editProfile);
  }, [presentSheet]);

  const openAiKey = useCallback(() => {
    presentSheet(SHEET_NAMES.aiKey);
  }, [presentSheet]);

  const pickDate = useCallback(
    (current: Date, onPick: (date: Date) => void) => {
      setDatePick({ current, onPick });
      Keyboard.dismiss();
      presentSheet(SHEET_NAMES.date);
    },
    [presentSheet],
  );

  const openSetPin = useCallback(
    (onComplete: (pin: string) => void) => {
      setPinSetup({ current: new Date(), onComplete });
      presentSheet(SHEET_NAMES.setPin);
    },
    [presentSheet],
  );

  const openDateFilter = useCallback(
    (range: DateRange | null, onChange: (range: DateRange | null) => void) => {
      setDateFilter({ range, onChange });
      Keyboard.dismiss();
      presentSheet(SHEET_NAMES.dateFilter);
    },
    [presentSheet],
  );

  return (
    <SheetsContext.Provider
      value={{
        state,
        session,
        datePick,
        dateFilter,
        pinSetup,
        openSetPin,
        openCreateEntry,
        openEditEntry,
        openEntryActions,
        openCreateWorkspace,
        openWorkspaceMenu,
        openMembers,
        openEditProfile,
        openAiKey,
        pickDate,
        openDateFilter,
      }}
    >
      {children}
    </SheetsContext.Provider>
  );
}

export function useSheets(): SheetsContextValue {
  const context = useContext(SheetsContext);
  if (!context) {
    throw new Error('useSheets must be used within a SheetsProvider');
  }
  return context;
}

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ConfirmProvider } from '@/components/ui/ConfirmSheet';
import { SheetRegistryProvider } from '@/components/ui/SheetRegistry';
import { ToastProvider } from '@/components/ui/Toast';
import { SheetsProvider, useSheets, type SheetsContextValue } from '@/features/shell/SheetsContext';
import { WorkspaceCard } from '@/features/workspace/WorkspaceCard';
import { WorkspaceMenuSheet } from '@/features/workspace/WorkspaceMenuSheet';
import { describeWorkspaceDeletion } from '@/features/workspace/workspaceMessages';
import type { Workspace } from '@/models/workspace';

const OWNER_UID = 'owner-1';
const mockAuthUser: { user: { uid: string } | null } = { user: { uid: OWNER_UID } };
const mockWorkspaces: { list: Workspace[] } = { list: [] };
const mockFirestore = {
  deleteWorkspace: jest.fn(),
  renameWorkspace: jest.fn(),
  removeMember: jest.fn(),
};
const mockReauthenticate = jest.fn();
const mockSheet = { present: jest.fn(), dismiss: jest.fn() };

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactLib = require('react');
  const { View: NativeView, TextInput: NativeTextInput } = require('react-native');
  const { createElement, forwardRef, useImperativeHandle } = ReactLib;
  return {
    BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) => children,
    BottomSheetModal: forwardRef((props: Record<string, unknown>, ref: unknown) => {
      useImperativeHandle(ref, () => ({ present: mockSheet.present, dismiss: mockSheet.dismiss }), []);
      return createElement(NativeView, null, props.children);
    }),
    BottomSheetScrollView: ({ contentContainerStyle, children }: Record<string, unknown>) =>
      createElement(NativeView, { style: contentContainerStyle }, children),
    BottomSheetView: ({ style, children }: Record<string, unknown>) =>
      createElement(NativeView, { style }, children),
    BottomSheetTextInput: NativeTextInput,
    useBottomSheetModal: () => ({ dismiss: mockSheet.dismiss }),
  };
});

jest.mock('@/state/AuthProvider', () => ({
  useAuth: () => ({ user: mockAuthUser.user, profile: null }),
}));
jest.mock('@/state/WorkspacesProvider', () => ({
  useWorkspaces: () => ({ workspaces: mockWorkspaces.list }),
}));
jest.mock('@/services/auth', () => ({
  reauthenticate: (...args: unknown[]) => mockReauthenticate(...args),
  currentUser: () => null,
}));
jest.mock('@/services/firestore/workspaces', () => ({
  deleteWorkspace: (...args: unknown[]) => mockFirestore.deleteWorkspace(...args),
  renameWorkspace: (...args: unknown[]) => mockFirestore.renameWorkspace(...args),
  removeMember: (...args: unknown[]) => mockFirestore.removeMember(...args),
}));

const baseWorkspace: Workspace = {
  id: 'ws-1',
  name: 'home',
  emoji: '🏡',
  currency: 'NPR',
  ownerId: OWNER_UID,
  members: [
    { uid: OWNER_UID, displayName: 'Owner', role: 'owner', joinedAt: new Date(0) },
    { uid: 'member-1', displayName: 'Sam', role: 'member', joinedAt: new Date(0) },
  ],
  invitedEmails: [],
  stats: { income: 1000, expense: 240, balance: 760, entries: 0 },
  createdAt: new Date(0),
};

const flush = () =>
  ReactTestRenderer.act(async () => {
    await new Promise(resolve => setTimeout(resolve, 0));
  });

function isPressable(node: ReactTestRenderer.ReactTestInstance) {
  const type = node.type as { displayName?: string; name?: string };
  if (typeof type === 'string') {
    return false;
  }
  return (type.displayName ?? type.name) === 'Pressable';
}

function textNodes(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return renderer.root.findAll(
    node => node.type === Text && React.Children.toArray(node.props.children).join('') === text,
  );
}

function hasText(renderer: ReactTestRenderer.ReactTestRenderer, text: string) {
  return textNodes(renderer, text).length > 0;
}

function ownerMarks(renderer: ReactTestRenderer.ReactTestRenderer) {
  return renderer.root.findAll(
    node => typeof node.type === 'string' && node.props.accessibilityLabel === 'You own this workspace',
  );
}

function pressText(renderer: ReactTestRenderer.ReactTestRenderer, label: string) {
  const [node] = textNodes(renderer, label);
  if (!node) {
    throw new Error(`No text "${label}"`);
  }
  let cursor: ReactTestRenderer.ReactTestInstance | null = node;
  while (cursor && !isPressable(cursor)) {
    cursor = cursor.parent;
  }
  if (!cursor) {
    throw new Error(`No pressable for "${label}"`);
  }
  ReactTestRenderer.act(() => {
    cursor!.props.onPress();
  });
}

function changeText(renderer: ReactTestRenderer.ReactTestRenderer, placeholder: string | undefined, value: string) {
  const field = renderer.root.find(
    node => node.type === TextInput && node.props.placeholder === placeholder,
  );
  ReactTestRenderer.act(() => {
    field.props.onChangeText(value);
  });
}

function fieldValue(renderer: ReactTestRenderer.ReactTestRenderer, placeholder: string | undefined) {
  return renderer.root.find(node => node.type === TextInput && node.props.placeholder === placeholder)
    .props.value as string;
}

function unmount(renderer: ReactTestRenderer.ReactTestRenderer) {
  ReactTestRenderer.act(() => {
    renderer.unmount();
  });
}

function Probe({ onSheets }: { onSheets: (value: SheetsContextValue) => void }) {
  onSheets(useSheets());
  return null;
}

async function renderMenu() {
  let sheets!: SheetsContextValue;
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(
      <ThemeProvider preference="light">
        <SheetRegistryProvider>
          <ToastProvider>
            <ConfirmProvider>
              <SheetsProvider>
                <Probe onSheets={value => (sheets = value)} />
                <WorkspaceMenuSheet />
              </SheetsProvider>
            </ConfirmProvider>
          </ToastProvider>
        </SheetRegistryProvider>
      </ThemeProvider>,
    );
  });
  await ReactTestRenderer.act(async () => {
    sheets.openWorkspaceMenu(mockWorkspaces.list[0]);
  });
  await flush();
  return { renderer, dismiss: mockSheet.dismiss };
}

beforeEach(() => {
  mockAuthUser.user = { uid: OWNER_UID };
  mockWorkspaces.list = [baseWorkspace];
  mockFirestore.deleteWorkspace.mockReset().mockResolvedValue(undefined);
  mockFirestore.renameWorkspace.mockReset().mockResolvedValue(undefined);
  mockFirestore.removeMember.mockReset().mockResolvedValue(undefined);
  mockReauthenticate.mockReset();
  mockSheet.present.mockReset();
  mockSheet.dismiss.mockReset();
});

describe('describeWorkspaceDeletion', () => {
  it('counts entries and warns about other members', () => {
    expect(describeWorkspaceDeletion({ ...baseWorkspace, stats: { ...baseWorkspace.stats, entries: 12 } })).toBe(
      'home and its 12 entries will be permanently deleted. Its 1 other member will lose access. Enter your password to confirm.',
    );
  });

  it('handles a solo workspace with no entries or exactly one entry', () => {
    const solo = { ...baseWorkspace, members: baseWorkspace.members.slice(0, 1) };
    expect(describeWorkspaceDeletion(solo)).toBe(
      'home and all of its entries will be permanently deleted. Enter your password to confirm.',
    );
    expect(describeWorkspaceDeletion({ ...solo, stats: { ...solo.stats, entries: 1 } })).toBe(
      'home and its 1 entry will be permanently deleted. Enter your password to confirm.',
    );
  });
});

describe('WorkspaceCard', () => {
  function renderCard(active: boolean) {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <SheetRegistryProvider>
            <SheetsProvider>
              <WorkspaceCard workspace={baseWorkspace} active={active} onOpen={() => {}} />
            </SheetsProvider>
          </SheetRegistryProvider>
        </ThemeProvider>,
      );
    });
    return renderer;
  }

  it('always exposes the options button, including on the active workspace', () => {
    const renderer = renderCard(true);
    const options = renderer.root.findAll(
      node => isPressable(node) && node.props.accessibilityLabel === 'Options for home',
    );
    expect(options).toHaveLength(1);
    expect(hasText(renderer, '2 members')).toBe(true);
    unmount(renderer);
    const inactive = renderCard(false);
    expect(
      inactive.root.findAll(node => isPressable(node) && node.props.accessibilityLabel === 'Options for home'),
    ).toHaveLength(1);
    unmount(inactive);
  });

  it('marks workspaces the signed-in user owns without changing the member count', () => {
    const owned = renderCard(false);
    expect(ownerMarks(owned)).toHaveLength(1);
    expect(hasText(owned, '2 members')).toBe(true);
    unmount(owned);

    mockAuthUser.user = { uid: 'member-1' };
    const shared = renderCard(false);
    expect(ownerMarks(shared)).toHaveLength(0);
    expect(hasText(shared, '2 members')).toBe(true);
    unmount(shared);
  });

  it('opens the workspace menu from the options button', () => {
    let sheets!: SheetsContextValue;
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ThemeProvider preference="light">
          <SheetRegistryProvider>
            <SheetsProvider>
              <Probe onSheets={value => (sheets = value)} />
              <WorkspaceCard workspace={baseWorkspace} active={false} onOpen={() => {}} />
            </SheetsProvider>
          </SheetRegistryProvider>
        </ThemeProvider>,
      );
    });
    const options = renderer.root.find(
      node => isPressable(node) && node.props.accessibilityLabel === 'Options for home',
    );
    ReactTestRenderer.act(() => {
      options.props.onPress();
    });
    expect(sheets.state).toEqual({ kind: 'workspaceMenu', workspace: baseWorkspace });
    unmount(renderer);
  });
});

describe('WorkspaceMenuSheet', () => {
  it('renames the workspace from a compact form', async () => {
    const { renderer } = await renderMenu();
    pressText(renderer, 'Rename');
    expect(hasText(renderer, 'Rename workspace')).toBe(true);
    expect(fieldValue(renderer, undefined)).toBe('home');
    expect(hasText(renderer, 'Members')).toBe(false);
    changeText(renderer, undefined, 'Household');
    await ReactTestRenderer.act(async () => {
      pressText(renderer, 'Save');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await flush();
    expect(mockFirestore.renameWorkspace).toHaveBeenCalledWith('ws-1', 'Household');
    expect(hasText(renderer, 'Workspace renamed')).toBe(true);
    expect(hasText(renderer, 'Rename workspace')).toBe(false);
    unmount(renderer);
  });

  it('refuses to delete until the account password is verified', async () => {
    mockReauthenticate.mockRejectedValueOnce({ code: 'auth/wrong-password', message: 'wrong' });
    const { renderer, dismiss } = await renderMenu();
    pressText(renderer, 'Delete workspace');
    await flush();
    expect(hasText(renderer, 'Delete workspace?')).toBe(true);
    expect(hasText(renderer, 'Rename workspace')).toBe(false);
    changeText(renderer, 'Password', 'nope');
    await ReactTestRenderer.act(async () => {
      pressText(renderer, 'Delete');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await flush();
    expect(mockReauthenticate).toHaveBeenCalledWith('nope');
    expect(hasText(renderer, 'Incorrect password. Please try again.')).toBe(true);
    expect(mockFirestore.deleteWorkspace).not.toHaveBeenCalled();
    expect(dismiss).not.toHaveBeenCalled();

    mockReauthenticate.mockResolvedValueOnce({});
    changeText(renderer, 'Password', 'hunter22');
    expect(hasText(renderer, 'Incorrect password. Please try again.')).toBe(false);
    await ReactTestRenderer.act(async () => {
      pressText(renderer, 'Delete');
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    await flush();
    expect(mockReauthenticate).toHaveBeenLastCalledWith('hunter22');
    expect(mockFirestore.deleteWorkspace).toHaveBeenCalledWith('ws-1');
    expect(dismiss).toHaveBeenCalledWith('workspaceMenu');
    expect(hasText(renderer, 'Workspace deleted')).toBe(true);
    unmount(renderer);
  });

  it('keeps the workspace when the password prompt is cancelled', async () => {
    const { renderer } = await renderMenu();
    pressText(renderer, 'Delete workspace');
    await flush();
    pressText(renderer, 'Cancel');
    await flush();
    expect(mockReauthenticate).not.toHaveBeenCalled();
    expect(mockFirestore.deleteWorkspace).not.toHaveBeenCalled();
    unmount(renderer);
  });

  it('lets a non-owner leave but not delete', async () => {
    mockAuthUser.user = { uid: 'member-1' };
    const { renderer } = await renderMenu();
    expect(hasText(renderer, 'Delete workspace')).toBe(false);
    expect(hasText(renderer, 'Leave workspace')).toBe(true);
    expect(hasText(renderer, 'Shared with you')).toBe(true);
    unmount(renderer);
  });
});

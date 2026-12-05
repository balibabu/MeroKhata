import { CreateWorkspaceSheet } from '@/features/workspace/CreateWorkspaceSheet';
import { MembersSheet } from '@/features/workspace/MembersSheet';
import { WorkspaceMenuSheet } from '@/features/workspace/WorkspaceMenuSheet';
import { DatePickerSheet } from '@/features/entries/DatePickerSheet';
import { DateFilterSheet } from '@/features/entries/DateFilterSheet';
import { EntryActionsSheet } from '@/features/entries/EntryActionsSheet';
import { EntrySheet } from '@/features/entries/EntrySheet';
import { EditProfileSheet } from '@/features/settings/EditProfileSheet';
import { AiKeySheet } from '@/features/settings/AiKeySheet';
import { SetPinSheet } from '@/features/lock/SetPinSheet';

export function AppSheets() {
  return (
    <>
      <EntrySheet />
      <EntryActionsSheet />
      <DatePickerSheet />
      <DateFilterSheet />
      <CreateWorkspaceSheet />
      <WorkspaceMenuSheet />
      <MembersSheet />
      <EditProfileSheet />
      <AiKeySheet />
      <SetPinSheet />
    </>
  );
}

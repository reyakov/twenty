import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider as JotaiProvider } from 'jotai';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { ThemeProvider } from 'twenty-ui/theme';

import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { SettingsWorkspaceMemberGroupRow } from '@/settings/members/components/groups/SettingsWorkspaceMemberGroupRow';
import { type WorkspaceMember } from '@/workspace-member/types/WorkspaceMember';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

const mockUseMutation = jest.fn();
const mockOpenDialog = jest.fn();

jest.mock('twenty-ui/components/feedback', () => ({
  ...jest.requireActual('twenty-ui/components/feedback'),
  useToast: () => ({ enqueueToast: jest.fn() }),
}));

jest.mock('@/ui/layout/dialog/hooks/useDialog', () => ({
  useDialog: () => ({ openDialog: mockOpenDialog }),
}));

jest.mock('@/ui/layout/dialog/components/ConfirmationDialog', () => ({
  ConfirmationDialog: ({
    dialogId,
    onConfirmClick,
  }: {
    dialogId: string;
    onConfirmClick: () => void;
  }) => <button aria-label={`confirm-${dialogId}`} onClick={onConfirmClick} />,
}));

jest.mock('@/ui/layout/dropdown/components/DropdownRoot', () => ({
  DropdownRoot: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock('@/ui/layout/dropdown/components/DropdownContent', () => ({
  DropdownContent: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock('twenty-ui/components/navigation', () => {
  const actual = jest.requireActual('twenty-ui/components/navigation');
  const passthrough = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );

  return {
    ...actual,
    Dropdown: {
      ...actual.Dropdown,
      Trigger: passthrough,
      Section: passthrough,
      Search: () => null,
      Separator: () => null,
      Empty: passthrough,
      OptionItem: passthrough,
      SelectionGroup: ({
        value,
        onValueChange,
      }: {
        value: string[];
        onValueChange: (value: string[]) => void;
      }) => (
        <button
          aria-label="select-next-member"
          onClick={() =>
            onValueChange([...value, 'teammate-member-id'].slice(0, 2))
          }
        />
      ),
    },
  };
});

jest.mock('@apollo/client/react', () => ({
  ...jest.requireActual('@apollo/client/react'),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
}));

dynamicActivate(SOURCE_LOCALE);

const GROUP_ID = 'group-id';
const MEMBER_ID = 'member-id';
const TEAMMATE_ID = 'teammate-member-id';

const buildWorkspaceMember = ({
  id,
  firstName,
}: {
  id: string;
  firstName: string;
}): WorkspaceMember =>
  ({
    __typename: 'WorkspaceMember',
    id,
    name: { __typename: 'FullName', firstName, lastName: 'Doe' },
    avatarUrl: null,
    userEmail: `${firstName.toLowerCase()}@example.com`,
  }) as WorkspaceMember;

const mockMutationFor = (documentName: string) => {
  const mutation = jest.fn();
  const {
    DeleteWorkspaceMemberGroupDocument,
    UpdateWorkspaceMemberGroupDocument,
  } = jest.requireActual('~/generated-metadata/graphql');

  mockUseMutation.mockImplementation((document) =>
    document ===
    (documentName === 'delete'
      ? DeleteWorkspaceMemberGroupDocument
      : UpdateWorkspaceMemberGroupDocument)
      ? [mutation]
      : [jest.fn()],
  );

  return mutation;
};

const renderRow = ({
  workspaceMemberIds = [MEMBER_ID],
}: { workspaceMemberIds?: string[] } = {}) => {
  const store = createStore();

  store.set(currentWorkspaceMembersState.atom, [
    buildWorkspaceMember({ id: MEMBER_ID, firstName: 'Jane' }),
    buildWorkspaceMember({ id: TEAMMATE_ID, firstName: 'John' }),
  ]);

  render(
    <JotaiProvider store={store}>
      <I18nProvider i18n={i18n}>
        <ThemeProvider colorScheme="light">
          <SettingsWorkspaceMemberGroupRow
            workspaceMemberGroup={{
              id: GROUP_ID,
              name: 'Sales',
              workspaceMemberIds,
            }}
          />
        </ThemeProvider>
      </I18nProvider>
    </JotaiProvider>,
  );
};

describe('SettingsWorkspaceMemberGroupRow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseMutation.mockReturnValue([jest.fn()]);
  });

  it('saves the whole member list when a member is picked', async () => {
    const updateWorkspaceMemberGroup = mockMutationFor('update');

    renderRow();

    await userEvent.click(
      screen.getByRole('button', { name: 'select-next-member' }),
    );

    await waitFor(() =>
      expect(updateWorkspaceMemberGroup).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: {
              workspaceMemberGroupId: GROUP_ID,
              workspaceMemberIds: [MEMBER_ID, TEAMMATE_ID],
            },
          },
        }),
      ),
    );
  });

  it('deletes the group once the deletion is confirmed', async () => {
    const deleteWorkspaceMemberGroup = mockMutationFor('delete');

    renderRow();

    await userEvent.click(screen.getByRole('button', { name: 'Delete group' }));

    expect(mockOpenDialog).toHaveBeenCalledWith(
      `confirm-delete-member-group-${GROUP_ID}`,
    );
    expect(deleteWorkspaceMemberGroup).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole('button', {
        name: `confirm-confirm-delete-member-group-${GROUP_ID}`,
      }),
    );

    await waitFor(() =>
      expect(deleteWorkspaceMemberGroup).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { workspaceMemberGroupId: GROUP_ID },
        }),
      ),
    );
  });

  it('renames the group on Enter', async () => {
    const updateWorkspaceMemberGroup = mockMutationFor('update');

    renderRow();

    const groupNameInput = screen.getByRole('textbox', { name: 'Group name' });

    await userEvent.clear(groupNameInput);
    await userEvent.type(groupNameInput, 'Revenue{Enter}');

    await waitFor(() =>
      expect(updateWorkspaceMemberGroup).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: { workspaceMemberGroupId: GROUP_ID, name: 'Revenue' },
          },
        }),
      ),
    );
  });

  it('discards the new name on Escape', async () => {
    const updateWorkspaceMemberGroup = mockMutationFor('update');

    renderRow();

    const groupNameInput = screen.getByRole('textbox', { name: 'Group name' });

    await userEvent.clear(groupNameInput);
    await userEvent.type(groupNameInput, 'Revenue{Escape}');
    await userEvent.tab();

    expect(groupNameInput).toHaveValue('Sales');
    expect(updateWorkspaceMemberGroup).not.toHaveBeenCalled();
  });

  it('saves the name once the input loses focus', async () => {
    const updateWorkspaceMemberGroup = mockMutationFor('update');

    renderRow();

    const groupNameInput = screen.getByRole('textbox', { name: 'Group name' });

    await userEvent.clear(groupNameInput);
    await userEvent.type(groupNameInput, 'Revenue');
    await userEvent.tab();

    await waitFor(() =>
      expect(updateWorkspaceMemberGroup).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: { workspaceMemberGroupId: GROUP_ID, name: 'Revenue' },
          },
        }),
      ),
    );
  });
});

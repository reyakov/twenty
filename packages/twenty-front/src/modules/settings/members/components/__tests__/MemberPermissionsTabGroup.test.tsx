import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createStore, Provider as JotaiProvider } from 'jotai';
import { MemoryRouter } from 'react-router-dom';
import { SOURCE_LOCALE } from 'twenty-shared/translations';
import { ThemeProvider } from 'twenty-ui/theme';

import { MemberPermissionsTab } from '@/settings/members/components/MemberPermissionsTab';
import { settingsPersistedRoleFamilyState } from '@/settings/roles/states/settingsPersistedRoleFamilyState';
import { type RoleWithPartialMembers } from '@/settings/roles/types/RoleWithPartialMembers';
import { dynamicActivate } from '~/utils/i18n/dynamicActivate';

const mockUseQuery = jest.fn();
const mockUpdateWorkspaceMemberGroupMembership = jest.fn();

jest.mock('twenty-ui/components/feedback', () => ({
  ...jest.requireActual('twenty-ui/components/feedback'),
  useToast: () => ({ enqueueToast: jest.fn() }),
}));

jest.mock('~/hooks/useNavigateSettings', () => ({
  useNavigateSettings: () => jest.fn(),
}));

jest.mock(
  '@/settings/roles/role-permissions/components/SettingsRolePermissions',
  () => ({ SettingsRolePermissions: () => null }),
);

jest.mock('@/ui/input/components/Select', () => ({
  Select: ({
    dropdownId,
    onChange,
  }: {
    dropdownId: string;
    onChange: (value: string) => void;
  }) => (
    <button
      aria-label={dropdownId}
      onClick={() =>
        onChange(dropdownId === 'member-group-select' ? 'group-id' : '')
      }
    />
  ),
}));

jest.mock('@apollo/client/react', () => ({
  ...jest.requireActual('@apollo/client/react'),
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (document: unknown) => {
    const { UpdateWorkspaceMemberGroupMembershipDocument } = jest.requireActual(
      '~/generated-metadata/graphql',
    );

    return document === UpdateWorkspaceMemberGroupMembershipDocument
      ? [mockUpdateWorkspaceMemberGroupMembership]
      : [jest.fn()];
  },
}));

dynamicActivate(SOURCE_LOCALE);

const ROLE_ID = '20202020-0000-4000-8000-000000000001';
const MEMBER_ID = '20202020-0000-4000-8000-000000000002';

const ROLE: RoleWithPartialMembers = {
  __typename: 'Role',
  id: ROLE_ID,
  label: 'Member',
  description: '',
  icon: 'IconUser',
  canUpdateAllSettings: false,
  canAccessAllTools: false,
  canAccessAllAgentChatChannels: false,
  canReadAllObjectRecords: true,
  canUpdateAllObjectRecords: true,
  canSoftDeleteAllObjectRecords: true,
  canDestroyAllObjectRecords: false,
  canBeAssignedToUsers: true,
  canBeAssignedToAgents: false,
  canBeAssignedToApiKeys: false,
  applicationId: 'application-id',
  isEditable: true,
  areRecordPermissionsEditable: true,
  workspaceMembers: [],
  agents: [],
  apiKeys: [],
  permissionFlags: [],
  objectPermissions: [],
  fieldPermissions: [],
  rowLevelPermissionPredicates: [],
  rowLevelPermissionPredicateGroups: [],
};

const SALES_GROUP = {
  __typename: 'WorkspaceMemberGroup' as const,
  id: 'group-id',
  name: 'Sales',
  workspaceMemberIds: [] as string[],
};

const renderTab = () => {
  const store = createStore();

  store.set(settingsPersistedRoleFamilyState.atomFamily(ROLE_ID), ROLE);

  render(
    <JotaiProvider store={store}>
      <I18nProvider i18n={i18n}>
        <ThemeProvider colorScheme="light">
          <MemoryRouter>
            <MemberPermissionsTab
              member={{ id: MEMBER_ID }}
              roles={[ROLE]}
              allRoles={[ROLE]}
            />
          </MemoryRouter>
        </ThemeProvider>
      </I18nProvider>
    </JotaiProvider>,
  );
};

describe('MemberPermissionsTab group', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('moves the member to the selected group', async () => {
    mockUseQuery.mockReturnValue({
      loading: false,
      data: { workspaceMemberGroups: [SALES_GROUP] },
    });

    renderTab();

    await userEvent.click(
      screen.getByRole('button', { name: 'member-group-select' }),
    );

    await waitFor(() =>
      expect(mockUpdateWorkspaceMemberGroupMembership).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            workspaceMemberId: MEMBER_ID,
            workspaceMemberGroupId: 'group-id',
          },
        }),
      ),
    );
  });

  it('offers no group select while the workspace has no group', async () => {
    mockUseQuery.mockReturnValue({
      loading: false,
      data: { workspaceMemberGroups: [] },
    });

    renderTab();

    expect(
      screen.getByRole('button', { name: 'member-role-select' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'member-group-select' }),
    ).not.toBeInTheDocument();
  });
});

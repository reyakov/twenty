import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { MultiSelectControl } from '@/ui/input/components/MultiSelectControl';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useMutation } from '@apollo/client/react';
import { isNonEmptyArray } from '@sniptt/guards';
import { useState } from 'react';
import { Dropdown } from 'twenty-ui/components/navigation';
import { useToast } from 'twenty-ui/components/feedback';
import { IconUsers } from 'twenty-ui/icon';
import { Avatar } from 'twenty-ui/primitives/data-display';
import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import {
  type WorkspaceMemberGroup,
  UpdateWorkspaceMemberGroupDocument,
} from '~/generated-metadata/graphql';

type SettingsWorkspaceMemberGroupMembersSelectProps = {
  workspaceMemberGroup: Pick<WorkspaceMemberGroup, 'id' | 'workspaceMemberIds'>;
  disabled?: boolean;
};

export const SettingsWorkspaceMemberGroupMembersSelect = ({
  workspaceMemberGroup,
  disabled = false,
}: SettingsWorkspaceMemberGroupMembersSelectProps) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const [searchInputValue, setSearchInputValue] = useState('');
  const currentWorkspaceMembers = useAtomStateValue(
    currentWorkspaceMembersState,
  );
  const [updateWorkspaceMemberGroup] = useMutation(
    UpdateWorkspaceMemberGroupDocument,
  );

  const listedWorkspaceMemberIds = new Set(
    currentWorkspaceMembers.map(({ id }) => id),
  );
  const listedWorkspaceMemberIdsInGroup =
    workspaceMemberGroup.workspaceMemberIds.filter((id) =>
      listedWorkspaceMemberIds.has(id),
    );
  // A deactivated member is not listed any more but stays in the group when the list is saved
  const unlistedWorkspaceMemberIdsInGroup =
    workspaceMemberGroup.workspaceMemberIds.filter(
      (id) => !listedWorkspaceMemberIds.has(id),
    );

  const selectableWorkspaceMembers = currentWorkspaceMembers.toSorted(
    (memberA, memberB) =>
      memberA.name.firstName.localeCompare(memberB.name.firstName) ||
      memberA.name.lastName.localeCompare(memberB.name.lastName),
  );
  const matchingWorkspaceMembers = selectableWorkspaceMembers.filter(
    ({ name }) =>
      `${name.firstName} ${name.lastName}`
        .toLowerCase()
        .includes(searchInputValue.toLowerCase()),
  );

  const handleValueChange = async (nextWorkspaceMemberIds: string[]) => {
    try {
      await updateWorkspaceMemberGroup({
        variables: {
          input: {
            workspaceMemberGroupId: workspaceMemberGroup.id,
            workspaceMemberIds: [
              ...unlistedWorkspaceMemberIdsInGroup,
              ...nextWorkspaceMemberIds,
            ],
          },
        },
        refetchQueries: ['GetWorkspaceMemberGroups'],
      });
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error ? error.message : t`Failed to update group`,
      });
    }
  };

  const selectControl = (
    <MultiSelectControl
      selectedOptions={[]}
      fixedIcon={IconUsers}
      fixedText={
        listedWorkspaceMemberIdsInGroup.length === 0
          ? t`No members`
          : plural(listedWorkspaceMemberIdsInGroup.length, {
              one: '# member',
              other: '# members',
            })
      }
      isDisabled={disabled}
      selectSizeVariant="small"
    />
  );

  if (disabled) {
    return selectControl;
  }

  return (
    <DropdownRoot
      dropdownId={`settings-workspace-member-group-members-${workspaceMemberGroup.id}`}
      type="picker"
      onOpenChange={(open) => {
        if (!open) {
          setSearchInputValue('');
        }
      }}
    >
      <Dropdown.Trigger render={<div />} nativeButton={false}>
        {selectControl}
      </Dropdown.Trigger>
      <DropdownContent
        width={GenericDropdownContentWidth.ExtraLarge}
        align="start"
        aria-label={t`Members`}
      >
        <Dropdown.Search
          value={searchInputValue}
          onValueChange={setSearchInputValue}
          placeholder={t`Search members`}
          aria-label={t`Search members`}
        />
        <Dropdown.Separator />
        {isNonEmptyArray(matchingWorkspaceMembers) ? (
          <Dropdown.SelectionGroup
            aria-label={t`Members`}
            multiple
            value={listedWorkspaceMemberIdsInGroup}
            onValueChange={handleValueChange}
          >
            <Dropdown.Section scrollable>
              {matchingWorkspaceMembers.map((workspaceMember) => {
                const workspaceMemberFullName = `${workspaceMember.name.firstName} ${workspaceMember.name.lastName}`;

                return (
                  <Dropdown.OptionItem
                    key={workspaceMember.id}
                    value={workspaceMember.id}
                    description={workspaceMember.userEmail}
                    startIcon={
                      <Avatar
                        shape="circle"
                        size="md"
                        name={workspaceMemberFullName}
                        colorSeed={workspaceMember.id}
                        src={workspaceMember.avatarUrl}
                      />
                    }
                  >
                    {workspaceMemberFullName}
                  </Dropdown.OptionItem>
                );
              })}
            </Dropdown.Section>
          </Dropdown.SelectionGroup>
        ) : (
          <Dropdown.Empty>{t`No members found`}</Dropdown.Empty>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};

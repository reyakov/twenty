import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { SettingsWorkspaceMembersMultiSelect } from '@/settings/members/components/SettingsWorkspaceMembersMultiSelect';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useMutation } from '@apollo/client/react';
import { useToast } from 'twenty-ui/components/feedback';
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

  return (
    <SettingsWorkspaceMembersMultiSelect
      dropdownId={`settings-workspace-member-group-members-${workspaceMemberGroup.id}`}
      value={listedWorkspaceMemberIdsInGroup}
      onChange={handleValueChange}
      disabled={disabled}
      selectSizeVariant="small"
    />
  );
};

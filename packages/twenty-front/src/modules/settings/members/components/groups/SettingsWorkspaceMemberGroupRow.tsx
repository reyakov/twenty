import { SettingsWorkspaceMemberGroupMembersSelect } from '@/settings/members/components/groups/SettingsWorkspaceMemberGroupMembersSelect';
import { StyledTextInput } from '@/ui/field/input/components/TextInput';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { ConfirmationDialog } from '@/ui/layout/dialog/components/ConfirmationDialog';
import { useDialog } from '@/ui/layout/dialog/hooks/useDialog';
import { LightIconButton } from 'twenty-ui/components/input';
import { useMutation } from '@apollo/client/react';
import { useState } from 'react';
import { useLingui } from '@lingui/react/macro';
import { useToast } from 'twenty-ui/components/feedback';
import { IconTrash } from 'twenty-ui/icon';
import {
  type WorkspaceMemberGroup,
  DeleteWorkspaceMemberGroupDocument,
  UpdateWorkspaceMemberGroupDocument,
} from '~/generated-metadata/graphql';

type SettingsWorkspaceMemberGroupRowProps = {
  workspaceMemberGroup: Pick<
    WorkspaceMemberGroup,
    'id' | 'name' | 'workspaceMemberIds'
  >;
};

export const SettingsWorkspaceMemberGroupRow = ({
  workspaceMemberGroup,
}: SettingsWorkspaceMemberGroupRowProps) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const { openDialog } = useDialog();
  const [nameDraft, setNameDraft] = useState<{
    groupId: string;
    value: string;
  } | null>(null);
  const [updateWorkspaceMemberGroup] = useMutation(
    UpdateWorkspaceMemberGroupDocument,
  );
  const [deleteWorkspaceMemberGroup] = useMutation(
    DeleteWorkspaceMemberGroupDocument,
  );

  const confirmDeleteDialogId = `confirm-delete-member-group-${workspaceMemberGroup.id}`;
  const nameDraftValue =
    nameDraft?.groupId === workspaceMemberGroup.id
      ? nameDraft.value
      : workspaceMemberGroup.name;

  const resetNameDraft = () => {
    setNameDraft(null);
  };

  const commitName = async () => {
    if (nameDraft?.groupId !== workspaceMemberGroup.id) {
      return;
    }

    const nextName = nameDraft.value.trim();

    resetNameDraft();

    if (nextName === '' || nextName === workspaceMemberGroup.name) {
      return;
    }

    try {
      await updateWorkspaceMemberGroup({
        variables: {
          input: {
            workspaceMemberGroupId: workspaceMemberGroup.id,
            name: nextName,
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

  const handleDelete = async () => {
    try {
      await deleteWorkspaceMemberGroup({
        variables: { workspaceMemberGroupId: workspaceMemberGroup.id },
        refetchQueries: ['GetWorkspaceMemberGroups'],
      });
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error ? error.message : t`Failed to delete group`,
      });
    }
  };

  return (
    <>
      <TableRow gridAutoColumns="332px 3fr 40px">
        <TableCell>
          <StyledTextInput
            aria-label={t`Group name`}
            value={nameDraftValue}
            onChange={(event) =>
              setNameDraft({
                groupId: workspaceMemberGroup.id,
                value: event.target.value,
              })
            }
            onFocus={(event) => event.currentTarget.select()}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                commitName();
              }

              if (event.key === 'Escape') {
                event.preventDefault();
                resetNameDraft();
              }
            }}
          />
        </TableCell>
        <TableCell>
          <SettingsWorkspaceMemberGroupMembersSelect
            workspaceMemberGroup={workspaceMemberGroup}
          />
        </TableCell>
        <TableCell align="right">
          <LightIconButton
            aria-label={t`Delete group`}
            onClick={() => openDialog(confirmDeleteDialogId)}
          >
            <IconTrash />
          </LightIconButton>
        </TableCell>
      </TableRow>
      <ConfirmationDialog
        dialogId={confirmDeleteDialogId}
        title={t`Delete group`}
        subtitle={t`Members of this group will see all records again if their role is limited to their group.`}
        confirmButtonText={t`Delete`}
        onConfirmClick={handleDelete}
      />
    </>
  );
};

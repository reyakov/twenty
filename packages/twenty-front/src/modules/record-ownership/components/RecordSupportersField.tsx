import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { useRecordSupporters } from '@/record-ownership/hooks/useRecordSupporters';
import { SettingsWorkspaceMembersMultiSelect } from '@/settings/members/components/SettingsWorkspaceMembersMultiSelect';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { WorkspaceMemberAvatarStack } from '@/workspace-member/components/WorkspaceMemberAvatarStack';
import { Skeleton } from 'twenty-ui/primitives/feedback';
import { themeCssVariables } from 'twenty-ui/theme';

// Aligned with the label column of the field rows next to it
const StyledRow = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[1]};
  min-height: 24px;
  width: 100%;
`;

const StyledLabel = styled.div`
  color: ${themeCssVariables.font.color.tertiary};
  font-size: ${themeCssVariables.font.size.sm};
  line-height: 24px;
  width: 90px;
`;

const StyledValue = styled.div`
  align-items: center;
  display: flex;
  gap: ${themeCssVariables.spacing[2]};
  min-height: 24px;
`;

type RecordSupportersFieldProps = {
  objectMetadataId: string;
  recordId: string;
};

export const RecordSupportersField = ({
  objectMetadataId,
  recordId,
}: RecordSupportersFieldProps) => {
  const { t } = useLingui();
  const currentWorkspaceMembers = useAtomStateValue(
    currentWorkspaceMembersState,
  );
  const { supporters, isLoading, isSaving, handleSupportersChange } =
    useRecordSupporters({ objectMetadataId, recordId });

  const supportersWorkspaceMembers = (supporters?.workspaceMemberIds ?? [])
    .map((workspaceMemberId) =>
      currentWorkspaceMembers.find(({ id }) => id === workspaceMemberId),
    )
    .filter(isDefined);

  return (
    <StyledRow data-testid="record-supporters-field">
      <StyledLabel>{t`Supporters`}</StyledLabel>
      <StyledValue>
        {isLoading ? (
          <Skeleton width={96} height={24} />
        ) : (
          supportersWorkspaceMembers.length > 0 && (
            <WorkspaceMemberAvatarStack
              defaultAvatarName={t`Supporter`}
              workspaceMembers={supportersWorkspaceMembers}
            />
          )
        )}
        {supporters?.canSet === true && (
          <SettingsWorkspaceMembersMultiSelect
            dropdownId={`record-supporters-${objectMetadataId}-${recordId}`}
            value={supporters?.workspaceMemberIds ?? []}
            onChange={handleSupportersChange}
            disabled={isSaving}
            selectSizeVariant="small"
            triggerLabel={(count) => (count > 0 ? t`Edit` : t`Add`)}
          />
        )}
      </StyledValue>
    </StyledRow>
  );
};

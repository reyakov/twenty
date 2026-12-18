import { currentWorkspaceMembersState } from '@/auth/states/currentWorkspaceMembersState';
import { FieldContext } from '@/object-record/record-field/ui/contexts/FieldContext';
import { useFieldFocus } from '@/object-record/record-field/ui/hooks/useFieldFocus';
import { MAX_RELATION_CHIPS_DISPLAYED_INLINE } from '@/object-record/record-field/ui/meta-types/display/constants/MaxRelationChipsDisplayedInline';
import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import { RecordInlineCell } from '@/object-record/record-inline-cell/components/RecordInlineCell';
import { useRecordSupporters } from '@/record-ownership/hooks/useRecordSupporters';
import { SettingsWorkspaceMembersMultiSelect } from '@/settings/members/components/SettingsWorkspaceMembersMultiSelect';
import { type PartialWorkspaceMember } from '@/settings/roles/types/RoleWithPartialMembers';
import { ActorDisplay } from '@/ui/field/display/components/ActorDisplay';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';
import { OverflowingList } from 'twenty-ui/components/layout';
import { getWorkspaceMemberNameOrEmail } from 'twenty-shared/workspace';
import { isDefined } from 'twenty-shared/utils';
import { themeCssVariables } from 'twenty-ui/theme';
import { FieldMetadataType } from '~/generated-metadata/graphql';

// Same label column as the field rows below it
const FIELD_LABEL_WIDTH = 90;

// Clicks bubble to the dropdown trigger around the row; the default handler would open an input for a field the record does not have
const openPickerFromTrigger = () => {};

const StyledContainer = styled.div<{ isInSection: boolean }>`
  padding-block: ${({ isInSection }) =>
    isInSection
      ? `var(--widget-card-title-padding-top) ${themeCssVariables.spacing[2]}`
      : `${themeCssVariables.spacing[3]} ${themeCssVariables.spacing[2]}`};
  padding-inline: ${({ isInSection }) =>
    isInSection ? 'var(--widget-card-padding-inline)' : '0'};
`;

const RecordSupportersValue = ({
  workspaceMembers,
}: {
  workspaceMembers: PartialWorkspaceMember[];
}) => {
  const { t } = useLingui();
  const { isFocused } = useFieldFocus();

  return (
    <OverflowingList
      overflowLabel={t`Show all items`}
      showOverflowCount={isFocused}
      maxInlineCount={MAX_RELATION_CHIPS_DISPLAYED_INLINE}
    >
      {workspaceMembers.map((workspaceMember) => (
        <ActorDisplay
          key={workspaceMember.id}
          name={getWorkspaceMemberNameOrEmail(workspaceMember)}
          workspaceMemberId={workspaceMember.id}
          avatarUrl={workspaceMember.avatarUrl}
        />
      ))}
    </OverflowingList>
  );
};

type RecordSupportersFieldProps = {
  objectMetadataId: string;
  recordId: string;
  // Sections indent their rows to line up with the group titles
  isInSection: boolean;
};

export const RecordSupportersField = ({
  objectMetadataId,
  recordId,
  isInSection,
}: RecordSupportersFieldProps) => {
  const { t } = useLingui();
  const label = t`Supporters`;
  const currentWorkspaceMembers = useAtomStateValue(
    currentWorkspaceMembersState,
  );
  const { supporters, isLoading, handleSupportersChange } = useRecordSupporters(
    { objectMetadataId, recordId },
  );

  const fieldDefinition = useMemo<FieldDefinition<FieldMetadata>>(
    () => ({
      fieldMetadataId: 'record-supporters',
      label,
      showLabel: true,
      labelWidth: FIELD_LABEL_WIDTH,
      iconName: 'IconUsers',
      type: FieldMetadataType.UUID,
      metadata: { fieldName: 'recordSupporters' },
    }),
    [label],
  );

  const workspaceMemberIds = supporters?.workspaceMemberIds ?? [];
  const supporterWorkspaceMembers = workspaceMemberIds
    .map((workspaceMemberId) =>
      currentWorkspaceMembers.find(({ id }) => id === workspaceMemberId),
    )
    .filter(isDefined);
  const canSet = supporters?.canSet === true;

  return (
    <StyledContainer
      isInSection={isInSection}
      data-testid="record-supporters-field"
    >
      <FieldContext.Provider
        value={{
          recordId,
          fieldDefinition,
          isLabelIdentifier: false,
          isDisplayModeFixHeight: true,
          isRecordFieldReadOnly: !canSet,
          overridenIsFieldEmpty: supporterWorkspaceMembers.length === 0,
          onOpenEditMode: openPickerFromTrigger,
        }}
      >
        {canSet ? (
          <SettingsWorkspaceMembersMultiSelect
            dropdownId={`record-supporters-${objectMetadataId}-${recordId}`}
            value={workspaceMemberIds}
            onChange={handleSupportersChange}
            trigger={
              <RecordInlineCell loading={isLoading}>
                <RecordSupportersValue
                  workspaceMembers={supporterWorkspaceMembers}
                />
              </RecordInlineCell>
            }
          />
        ) : (
          <RecordInlineCell loading={isLoading}>
            <RecordSupportersValue
              workspaceMembers={supporterWorkspaceMembers}
            />
          </RecordInlineCell>
        )}
      </FieldContext.Provider>
    </StyledContainer>
  );
};

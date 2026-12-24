import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type SupporterInheritanceCandidateField } from '@/record-ownership/utils/findSupporterInheritanceCandidateFields';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { MultiSelectControl } from '@/ui/input/components/MultiSelectControl';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { useToast } from 'twenty-ui/components/feedback';
import { useIcons } from 'twenty-ui/icon/provider';
import {
  RecordSupporterInheritancePathsDocument,
  SetRecordSupporterInheritancePathsDocument,
} from '~/generated-metadata/graphql';

type SettingsObjectSupporterInheritanceSectionProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
  candidateFields: SupporterInheritanceCandidateField[];
  isReadOnly: boolean;
};

export const SettingsObjectSupporterInheritanceSection = ({
  objectMetadataItem,
  candidateFields,
  isReadOnly,
}: SettingsObjectSupporterInheritanceSectionProps) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const { enqueueToast } = useToast();
  const { data } = useQuery(RecordSupporterInheritancePathsDocument, {
    variables: { objectMetadataId: objectMetadataItem.id },
    skip: candidateFields.length === 0,
  });
  const [setSupporterInheritancePaths, { loading: isSaving }] = useMutation(
    SetRecordSupporterInheritancePathsDocument,
    {
      refetchQueries: [RecordSupporterInheritancePathsDocument],
      awaitRefetchQueries: true,
    },
  );

  if (candidateFields.length === 0) {
    return null;
  }

  const candidateFieldById = new Map(
    candidateFields.map((candidate) => [
      candidate.fieldMetadataItem.id,
      candidate,
    ]),
  );
  const selectedFieldMetadataIds = (data?.recordSupporterInheritancePaths ?? [])
    .map(({ relationFieldMetadataId }) => relationFieldMetadataId)
    .filter((fieldMetadataId) => candidateFieldById.has(fieldMetadataId));
  const selectedCandidates = selectedFieldMetadataIds
    .map((fieldMetadataId) => candidateFieldById.get(fieldMetadataId))
    .filter(isDefined);
  const selectedOptions = selectedCandidates.map(({ fieldMetadataItem }) => ({
    label: fieldMetadataItem.label,
    Icon: getIcon(fieldMetadataItem.icon),
  }));
  const fixedText =
    selectedOptions.length === 0
      ? t`None`
      : selectedOptions.map(({ label }) => label).join(', ');

  const handleChange = async (relationFieldMetadataIds: string[]) => {
    try {
      await setSupporterInheritancePaths({
        variables: {
          input: {
            targetObjectMetadataId: objectMetadataItem.id,
            relationFieldMetadataIds,
          },
        },
      });
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error
            ? error.message
            : t`Failed to update supporter inheritance`,
      });
    }
  };

  return (
    <DropdownRoot
      dropdownId={`object-supporter-inheritance-${objectMetadataItem.id}`}
      type="picker"
    >
      <Dropdown.Trigger render={<div />} nativeButton={false}>
        <MultiSelectControl
          selectedOptions={selectedOptions}
          fixedText={fixedText}
          isDisabled={isReadOnly || isSaving}
        />
      </Dropdown.Trigger>
      <DropdownContent
        width={GenericDropdownContentWidth.ExtraExtraLarge}
        align="start"
        sideOffset={4}
        aria-label={t`Supporter inheritance relations`}
      >
        <Dropdown.SelectionGroup
          aria-label={t`Supporter inheritance relations`}
          multiple
          value={selectedFieldMetadataIds}
          onValueChange={handleChange}
        >
          <Dropdown.Section scrollable>
            {candidateFields.map(
              ({ fieldMetadataItem, targetObjectMetadataItem }) => (
                <Dropdown.OptionItem
                  key={fieldMetadataItem.id}
                  value={fieldMetadataItem.id}
                  description={targetObjectMetadataItem.labelSingular}
                  startIcon={
                    <SelectOptionIcon Icon={getIcon(fieldMetadataItem.icon)} />
                  }
                >
                  {fieldMetadataItem.label}
                </Dropdown.OptionItem>
              ),
            )}
          </Dropdown.Section>
        </Dropdown.SelectionGroup>
      </DropdownContent>
    </DropdownRoot>
  );
};

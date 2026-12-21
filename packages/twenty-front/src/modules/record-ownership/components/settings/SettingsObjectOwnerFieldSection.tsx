import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { useRecordOwnerFieldCandidates } from '@/record-ownership/hooks/useRecordOwnerFieldCandidates';
import { recordOwnerFieldMetadataIdByObjectMetadataIdState } from '@/record-ownership/states/recordOwnerFieldMetadataIdByObjectMetadataIdState';
import { Select } from '@/ui/input/components/Select';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { isDefined } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { IconCircleOff } from 'twenty-ui/icon';
import { useIcons } from 'twenty-ui/icon/provider';
import { type SelectOption } from 'twenty-ui/primitives/input';
import {
  RecordOwnerFieldDocument,
  SetRecordOwnerFieldDocument,
} from '~/generated-metadata/graphql';

type SettingsObjectOwnerFieldSectionProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
  isReadOnly: boolean;
};

export const SettingsObjectOwnerFieldSection = ({
  objectMetadataItem,
  isReadOnly,
}: SettingsObjectOwnerFieldSectionProps) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const { enqueueToast } = useToast();
  const candidateFields = useRecordOwnerFieldCandidates(objectMetadataItem);
  const setRecordOwnerFieldMetadataIdByObjectMetadataId = useSetAtomState(
    recordOwnerFieldMetadataIdByObjectMetadataIdState,
  );
  const { data } = useQuery(RecordOwnerFieldDocument, {
    variables: { objectMetadataId: objectMetadataItem.id },
    skip: candidateFields.length < 2,
  });
  const [setRecordOwnerField, { loading: isSaving }] = useMutation(
    SetRecordOwnerFieldDocument,
    {
      refetchQueries: [RecordOwnerFieldDocument],
      awaitRefetchQueries: true,
    },
  );

  const recordOwnerField = data?.recordOwnerField;

  if (candidateFields.length < 2 || !isDefined(recordOwnerField)) {
    return null;
  }

  const handleOwnerFieldChange = async (
    ownerFieldMetadataId: string | null,
  ) => {
    try {
      await setRecordOwnerField({
        variables: {
          input: {
            objectMetadataId: objectMetadataItem.id,
            ownerFieldMetadataId,
          },
        },
      });
      setRecordOwnerFieldMetadataIdByObjectMetadataId(
        (previousRecordOwnerFieldMetadataIdByObjectMetadataId) => {
          if (!isDefined(ownerFieldMetadataId)) {
            const {
              [objectMetadataItem.id]: _removedOwnerFieldMetadataId,
              ...remainingRecordOwnerFieldMetadataIdByObjectMetadataId
            } = previousRecordOwnerFieldMetadataIdByObjectMetadataId;

            return remainingRecordOwnerFieldMetadataIdByObjectMetadataId;
          }

          return {
            ...previousRecordOwnerFieldMetadataIdByObjectMetadataId,
            [objectMetadataItem.id]: ownerFieldMetadataId,
          };
        },
      );
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error
            ? error.message
            : t`Failed to update the owner field`,
      });
    }
  };

  const ownerFieldOptions: SelectOption<string | null>[] = candidateFields.map(
    (fieldMetadataItem) => ({
      Icon: getIcon(fieldMetadataItem.icon),
      label: fieldMetadataItem.label,
      value: fieldMetadataItem.id,
    }),
  );
  // Naming the choice is only needed to leave the standard convention of the object
  const automaticOption: SelectOption<string | null> = {
    Icon: IconCircleOff,
    label: recordOwnerField.isCustomized ? t`Automatic` : t`Not set`,
    value: null,
  };

  return (
    <Select
      label={t`Owner field`}
      fullWidth
      dropdownId={`object-owner-field-${objectMetadataItem.id}`}
      emptyOption={automaticOption}
      options={ownerFieldOptions}
      value={recordOwnerField.ownerFieldMetadataId}
      disabled={isReadOnly || isSaving}
      onChange={handleOwnerFieldChange}
    />
  );
};

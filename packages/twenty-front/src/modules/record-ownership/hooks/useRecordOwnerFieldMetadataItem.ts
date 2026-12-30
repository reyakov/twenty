import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { recordOwnerFieldMetadataIdByObjectMetadataIdState } from '@/record-ownership/states/recordOwnerFieldMetadataIdByObjectMetadataIdState';
import { resolveRecordOwnerFieldMetadataItem } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useMemo } from 'react';

export const useRecordOwnerFieldMetadataItem = (
  objectMetadataItem: EnrichedObjectMetadataItem,
) => {
  const { objectMetadataItems } = useObjectMetadataItems();
  const recordOwnerFieldMetadataIdByObjectMetadataId = useAtomStateValue(
    recordOwnerFieldMetadataIdByObjectMetadataIdState,
  );

  return useMemo(
    () =>
      resolveRecordOwnerFieldMetadataItem({
        objectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId:
          recordOwnerFieldMetadataIdByObjectMetadataId,
      }),
    [
      objectMetadataItem,
      objectMetadataItems,
      recordOwnerFieldMetadataIdByObjectMetadataId,
    ],
  );
};

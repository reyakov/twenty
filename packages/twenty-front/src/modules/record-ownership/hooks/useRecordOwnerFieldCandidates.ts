import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { findRecordOwnerCandidateFields } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { useMemo } from 'react';

export const useRecordOwnerFieldCandidates = (
  objectMetadataItem: EnrichedObjectMetadataItem,
) => {
  const { objectMetadataItems } = useObjectMetadataItems();

  return useMemo(
    () =>
      findRecordOwnerCandidateFields({
        objectMetadataItem,
        objectMetadataItems,
      }),
    [objectMetadataItem, objectMetadataItems],
  );
};

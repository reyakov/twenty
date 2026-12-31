import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { findRecordOwnerInheritanceCandidateFields } from '@/record-ownership/utils/findRecordOwnerInheritanceCandidateFields';
import { useMemo } from 'react';

export const useRecordOwnerInheritanceCandidateFields = (
  objectMetadataItem: EnrichedObjectMetadataItem,
) => {
  const { objectMetadataItems } = useObjectMetadataItems();

  return useMemo(
    () =>
      findRecordOwnerInheritanceCandidateFields({
        objectMetadataItem,
        objectMetadataItems,
      }),
    [objectMetadataItem, objectMetadataItems],
  );
};

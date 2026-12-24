import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { findSupporterInheritanceCandidateFields } from '@/record-ownership/utils/findSupporterInheritanceCandidateFields';
import { useMemo } from 'react';

export const useSupporterInheritanceCandidateFields = (
  objectMetadataItem: EnrichedObjectMetadataItem,
) => {
  const { objectMetadataItems } = useObjectMetadataItems();

  return useMemo(
    () =>
      findSupporterInheritanceCandidateFields({
        objectMetadataItem,
        objectMetadataItems,
      }),
    [objectMetadataItem, objectMetadataItems],
  );
};

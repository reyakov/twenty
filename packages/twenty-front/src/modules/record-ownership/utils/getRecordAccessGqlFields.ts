import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { hasObjectMetadataItemFieldCreatedBy } from '@/object-metadata/utils/hasObjectMetadataItemFieldCreatedBy';
import { resolveRecordOwnerFieldMetadataItem } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { type RecordGqlFields } from 'twenty-shared/types';

// Tells who owns each listed record, so fields restricted to the owner or to supporters open for edition on the right rows
export const getRecordAccessGqlFields = ({
  objectMetadataItem,
  objectMetadataItems,
  ownerFieldMetadataIdByObjectMetadataId,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
}): RecordGqlFields => {
  const ownerField = resolveRecordOwnerFieldMetadataItem({
    objectMetadataItem,
    objectMetadataItems,
    ownerFieldMetadataIdByObjectMetadataId,
  });

  return {
    ...(hasObjectMetadataItemFieldCreatedBy(objectMetadataItem)
      ? { createdBy: { workspaceMemberId: true } }
      : {}),
    ...(ownerField ? { [`${ownerField.name}Id`]: true } : {}),
  };
};

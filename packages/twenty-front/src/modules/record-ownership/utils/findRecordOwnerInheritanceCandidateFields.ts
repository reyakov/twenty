import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { isBusinessRecordObject } from '@/record-ownership/utils/isBusinessRecordObject';
import { findRecordOwnerCandidateFields } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

export type RecordOwnerInheritanceCandidateField = {
  fieldMetadataItem: FieldMetadataItem;
  targetObjectMetadataItem: EnrichedObjectMetadataItem;
};

export const findRecordOwnerInheritanceCandidateFields = ({
  objectMetadataItem,
  objectMetadataItems,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
}): RecordOwnerInheritanceCandidateField[] => {
  const candidateFields: RecordOwnerInheritanceCandidateField[] = [];

  for (const field of objectMetadataItem.fields) {
    if (
      field.isActive === false ||
      field.type !== FieldMetadataType.RELATION ||
      field.settings?.relationType !== RelationType.MANY_TO_ONE
    ) {
      continue;
    }

    const targetObjectMetadataId = field.relation?.targetObjectMetadata.id;

    if (
      !isDefined(targetObjectMetadataId) ||
      targetObjectMetadataId === objectMetadataItem.id
    ) {
      continue;
    }

    const targetObjectMetadataItem = objectMetadataItems.find(
      ({ id }) => id === targetObjectMetadataId,
    );

    if (
      !isDefined(targetObjectMetadataItem) ||
      !isBusinessRecordObject(targetObjectMetadataItem) ||
      findRecordOwnerCandidateFields({
        objectMetadataItem: targetObjectMetadataItem,
        objectMetadataItems,
      }).length === 0
    ) {
      continue;
    }

    candidateFields.push({
      fieldMetadataItem: field,
      targetObjectMetadataItem,
    });
  }

  return candidateFields;
};

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

export type SupporterInheritanceCandidateField = {
  fieldMetadataItem: FieldMetadataItem;
  targetObjectMetadataItem: EnrichedObjectMetadataItem;
};

const excludedTargetObjectUniversalIdentifiers: ReadonlySet<string> = new Set([
  STANDARD_OBJECTS.dashboard.universalIdentifier,
]);

export const findSupporterInheritanceCandidateFields = ({
  objectMetadataItem,
  objectMetadataItems,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
}): SupporterInheritanceCandidateField[] => {
  const candidateFields: SupporterInheritanceCandidateField[] = [];

  for (const field of objectMetadataItem.fields) {
    if (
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
      targetObjectMetadataItem.isSystem ||
      excludedTargetObjectUniversalIdentifiers.has(
        targetObjectMetadataItem.universalIdentifier,
      ) ||
      !targetObjectMetadataItem.fields.some(({ name }) => name === 'supporters')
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

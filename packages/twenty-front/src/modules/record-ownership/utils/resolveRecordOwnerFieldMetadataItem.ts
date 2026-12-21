import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR } from 'twenty-shared/constants';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

const WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR = 'workspaceMember';

export const findRecordOwnerCandidateFields = ({
  objectMetadataItem,
  objectMetadataItems,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
}): FieldMetadataItem[] => {
  const workspaceMemberObjectMetadataItem = objectMetadataItems.find(
    ({ nameSingular }) =>
      nameSingular === WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR,
  );

  if (!isDefined(workspaceMemberObjectMetadataItem)) {
    return [];
  }

  return objectMetadataItem.fields.filter(
    (field) =>
      field.type === FieldMetadataType.RELATION &&
      field.settings?.relationType === RelationType.MANY_TO_ONE &&
      field.relation?.targetObjectMetadata.id ===
        workspaceMemberObjectMetadataItem.id,
  );
};

// Mirrors the server: an admin choice wins, then the standard object convention, then the only member relation
export const resolveRecordOwnerFieldMetadataItem = ({
  objectMetadataItem,
  objectMetadataItems,
  ownerFieldMetadataIdByObjectMetadataId,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string>;
}): FieldMetadataItem | undefined => {
  const candidateFields = findRecordOwnerCandidateFields({
    objectMetadataItem,
    objectMetadataItems,
  });
  const storedFieldMetadataId =
    ownerFieldMetadataIdByObjectMetadataId[objectMetadataItem.id];
  const storedField = candidateFields.find(
    ({ id }) => id === storedFieldMetadataId,
  );

  if (isDefined(storedField)) {
    return storedField;
  }

  const standardFieldName =
    OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR[
      objectMetadataItem.nameSingular
    ];
  const standardField = candidateFields.find(
    ({ name }) => name === standardFieldName,
  );

  if (isDefined(standardField)) {
    return standardField;
  }

  return candidateFields.length === 1 ? candidateFields[0] : undefined;
};

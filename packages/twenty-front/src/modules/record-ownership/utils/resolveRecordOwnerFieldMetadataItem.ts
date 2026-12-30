import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR } from 'twenty-shared/constants';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

const RECORD_OWNER_OBJECT_NAME_SINGULAR = 'recordOwner';
const WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR = 'workspaceMember';

export const findRecordOwnerCandidateFields = ({
  objectMetadataItem,
  objectMetadataItems,
}: {
  objectMetadataItem: EnrichedObjectMetadataItem;
  objectMetadataItems: EnrichedObjectMetadataItem[];
}): FieldMetadataItem[] => {
  const recordOwnerObjectMetadataItem = objectMetadataItems.find(
    ({ nameSingular }) => nameSingular === RECORD_OWNER_OBJECT_NAME_SINGULAR,
  );
  const workspaceMemberObjectMetadataItem = objectMetadataItems.find(
    ({ nameSingular }) =>
      nameSingular === WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR,
  );

  if (
    !isDefined(recordOwnerObjectMetadataItem) ||
    !isDefined(workspaceMemberObjectMetadataItem)
  ) {
    return [];
  }

  const recordOwnerWorkspaceMemberField =
    recordOwnerObjectMetadataItem.fields.find(
      ({ name, relation }) =>
        name === WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR &&
        relation?.targetObjectMetadata.id ===
          workspaceMemberObjectMetadataItem.id,
    );

  if (!isDefined(recordOwnerWorkspaceMemberField)) {
    return [];
  }

  const recordOwnerFieldIds = new Set(
    recordOwnerObjectMetadataItem.fields.map(({ id }) => id),
  );

  return objectMetadataItem.fields.filter(
    (field) =>
      field.isActive &&
      field.type === FieldMetadataType.RELATION &&
      field.settings?.relationType === RelationType.ONE_TO_MANY &&
      field.settings?.junctionTargetFieldId ===
        recordOwnerWorkspaceMemberField.id &&
      field.relation?.targetObjectMetadata.id ===
        recordOwnerObjectMetadataItem.id &&
      isDefined(field.relation?.targetFieldMetadata) &&
      recordOwnerFieldIds.has(field.relation?.targetFieldMetadata.id),
  );
};

// Mirrors the server: an admin choice wins, then the standard object convention, then the only candidate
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

  const accountOwnerField = candidateFields.find(
    ({ name }) => name === 'accountOwner',
  );

  if (isDefined(accountOwnerField)) {
    return accountOwnerField;
  }

  return candidateFields.length === 1 ? candidateFields[0] : undefined;
};

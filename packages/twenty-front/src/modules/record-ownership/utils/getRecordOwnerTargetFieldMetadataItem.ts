import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

const WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR = 'workspaceMember';

export const getRecordOwnerTargetFieldMetadataItem = ({
  fieldMetadataItem,
  objectMetadataItems,
}: {
  fieldMetadataItem: Pick<FieldMetadataItem, 'type' | 'settings' | 'relation'>;
  objectMetadataItems: EnrichedObjectMetadataItem[];
}): FieldMetadataItem | undefined => {
  if (fieldMetadataItem.type !== FieldMetadataType.RELATION) {
    return undefined;
  }

  const junctionTargetFieldId =
    fieldMetadataItem.settings?.junctionTargetFieldId;

  if (!isDefined(junctionTargetFieldId)) {
    return undefined;
  }

  const junctionObjectMetadataItem = objectMetadataItems.find(
    ({ id }) => id === fieldMetadataItem.relation?.targetObjectMetadata.id,
  );
  const targetFieldMetadataItem = junctionObjectMetadataItem?.fields.find(
    ({ id, type, relation }) =>
      id === junctionTargetFieldId &&
      type === FieldMetadataType.RELATION &&
      relation?.targetObjectMetadata.nameSingular ===
        WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR,
  );

  return targetFieldMetadataItem;
};

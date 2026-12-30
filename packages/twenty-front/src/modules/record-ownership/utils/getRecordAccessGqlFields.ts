import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { hasObjectMetadataItemFieldCreatedBy } from '@/object-metadata/utils/hasObjectMetadataItemFieldCreatedBy';
import { generateJunctionRelationGqlFields } from '@/object-record/graphql/record-gql-fields/utils/generateJunctionRelationGqlFields';
import { resolveJunctionConfig } from '@/object-record/record-field/ui/utils/junction/resolveJunctionConfig';
import { isUsableJunctionConfig } from '@/object-record/record-field/ui/utils/junction/isUsableJunctionConfig';
import { resolveRecordOwnerFieldMetadataItem } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { isDefined } from 'twenty-shared/utils';
import { type RecordGqlFields } from 'twenty-shared/types';

// Tells which listed records the current member owns so owner-restricted fields open for edition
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
  const recordOwnerObjectMetadataItem = isDefined(ownerField)
    ? objectMetadataItems.find(
        ({ id }) => id === ownerField.relation?.targetObjectMetadata.id,
      )
    : undefined;
  const junctionConfig =
    isDefined(ownerField) && isDefined(recordOwnerObjectMetadataItem)
      ? resolveJunctionConfig({
          settings: ownerField.settings,
          relationObjectMetadataId: recordOwnerObjectMetadataItem.id,
          relationTargetFieldMetadataId:
            ownerField.relation?.targetFieldMetadata.id,
          sourceObjectMetadataId: objectMetadataItem.id,
          objectMetadataItems,
        })
      : null;

  return {
    ...(hasObjectMetadataItemFieldCreatedBy(objectMetadataItem)
      ? { createdBy: { workspaceMemberId: true } }
      : {}),
    ...(isUsableJunctionConfig(junctionConfig) && isDefined(ownerField)
      ? {
          [ownerField.name]: generateJunctionRelationGqlFields({
            junctionConfig,
            objectMetadataItems,
          }),
        }
      : {}),
  };
};

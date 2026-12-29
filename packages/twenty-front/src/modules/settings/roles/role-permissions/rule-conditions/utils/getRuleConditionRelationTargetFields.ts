/* @license Enterprise */

import {
  FieldMetadataType,
  StandardObjectNameSingular,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type RowLevelPermissionPredicate } from '~/generated-metadata/graphql';

type ObjectMetadataItemsByIdMap = Map<string, EnrichedObjectMetadataItem>;

export const getRuleConditionRelationTargetFields = ({
  sourceFieldMetadataItem,
  objectMetadataItemsByIdMap,
}: {
  sourceFieldMetadataItem: Pick<FieldMetadataItem, 'type' | 'relation'>;
  objectMetadataItemsByIdMap: ObjectMetadataItemsByIdMap;
}): FieldMetadataItem[] => {
  if (sourceFieldMetadataItem.type !== FieldMetadataType.RELATION) {
    return [];
  }

  const targetObjectMetadataId =
    sourceFieldMetadataItem.relation?.targetObjectMetadata.id;

  if (!isDefined(targetObjectMetadataId)) {
    return [];
  }

  return (
    objectMetadataItemsByIdMap
      .get(targetObjectMetadataId)
      ?.readableFields.filter(
        (fieldMetadataItem) =>
          fieldMetadataItem.isActive &&
          fieldMetadataItem.type === FieldMetadataType.RELATION &&
          fieldMetadataItem.relation?.targetObjectMetadata.nameSingular ===
            StandardObjectNameSingular.WorkspaceMember,
      ) ?? []
  );
};

export const isRuleConditionRelationPredicateManagedByFilters = ({
  predicate,
  objectMetadataItem,
  objectMetadataItemsByIdMap,
}: {
  predicate: Pick<
    RowLevelPermissionPredicate,
    'fieldMetadataId' | 'relationFieldMetadataId'
  >;
  objectMetadataItem: Pick<EnrichedObjectMetadataItem, 'readableFields'>;
  objectMetadataItemsByIdMap: ObjectMetadataItemsByIdMap;
}): boolean => {
  if (!isDefined(predicate.relationFieldMetadataId)) {
    return false;
  }

  const sourceFieldMetadataItem = objectMetadataItem.readableFields.find(
    (field) => field.id === predicate.relationFieldMetadataId && field.isActive,
  );

  if (!isDefined(sourceFieldMetadataItem)) {
    return false;
  }

  return getRuleConditionRelationTargetFields({
    sourceFieldMetadataItem,
    objectMetadataItemsByIdMap,
  }).some((field) => field.id === predicate.fieldMetadataId);
};

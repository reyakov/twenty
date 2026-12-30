/* @license Enterprise */

import {
  flattenRowLevelPermissionRuleManifests,
  type RowLevelRecordsPermissionsManifest,
} from 'twenty-shared/application';
import { isDefined } from 'twenty-shared/utils';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type RecordFilterGroup } from '@/object-record/record-filter-group/types/RecordFilterGroup';
import { type RecordFilter } from '@/object-record/record-filter/types/RecordFilter';
import { isRuleConditionRelationPredicateManagedByFilters } from '@/settings/roles/role-permissions/rule-conditions/utils/getRuleConditionRelationTargetFields';
import { getPredicateFromManifest } from '@/settings/roles/role-permissions/rule-conditions/utils/getPredicateFromManifest';
import {
  convertPredicateGroupManifestToRecordFilterGroup,
  convertPredicateToRecordFilter,
} from '@/settings/roles/role-permissions/rule-conditions/utils/rowLevelPermissionPredicateConversion';

export const getRuleConditionFilters = ({
  rule,
  objectUniversalIdentifier,
  fieldMetadataIdByUniversalIdentifier,
  filterableFieldMetadataItems,
  objectMetadataItem,
  fieldMetadataItemByIdMap,
  objectMetadataItemsByIdMap,
}: {
  rule: RowLevelRecordsPermissionsManifest | undefined;
  objectUniversalIdentifier: string;
  fieldMetadataIdByUniversalIdentifier: Map<string, string>;
  filterableFieldMetadataItems: FieldMetadataItem[];
  objectMetadataItem?: Pick<EnrichedObjectMetadataItem, 'readableFields'>;
  fieldMetadataItemByIdMap?: Map<string, FieldMetadataItem>;
  objectMetadataItemsByIdMap?: Map<string, EnrichedObjectMetadataItem>;
}): {
  recordFilters: RecordFilter[];
  recordFilterGroups: RecordFilterGroup[];
} => {
  if (!isDefined(rule)) {
    return { recordFilters: [], recordFilterGroups: [] };
  }

  const { predicates, predicateGroups } =
    flattenRowLevelPermissionRuleManifests({
      rules: [{ ...rule, objectUniversalIdentifier }],
    });

  const recordFilters = predicates
    .map((predicateManifest) => {
      const predicate = getPredicateFromManifest({
        predicateManifest,
        fieldMetadataIdByUniversalIdentifier,
      });

      if (isDefined(predicate.relationFieldMetadataId)) {
        if (
          !isDefined(objectMetadataItem) ||
          !isDefined(objectMetadataItemsByIdMap) ||
          !isRuleConditionRelationPredicateManagedByFilters({
            predicate,
            objectMetadataItem,
            objectMetadataItemsByIdMap,
          })
        ) {
          return null;
        }

        return convertPredicateToRecordFilter(
          predicate,
          fieldMetadataItemByIdMap?.get(predicate.fieldMetadataId),
          fieldMetadataItemByIdMap?.get(predicate.relationFieldMetadataId),
        );
      }

      return convertPredicateToRecordFilter(
        predicate,
        filterableFieldMetadataItems.find(
          ({ id }) => id === predicate.fieldMetadataId,
        ),
      );
    })
    .filter(isDefined);

  return {
    recordFilters,
    recordFilterGroups: predicateGroups.map(
      convertPredicateGroupManifestToRecordFilterGroup,
    ),
  };
};

/* @license Enterprise */

import {
  flattenRowLevelPermissionRuleManifests,
  nestRowLevelPermissionRuleManifests,
  type RowLevelRecordsPermissionsManifest,
} from 'twenty-shared/application';
import { isDefined, isNonEmptyArray } from 'twenty-shared/utils';

import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type RecordFilterGroup } from '@/object-record/record-filter-group/types/RecordFilterGroup';
import { type RecordFilter } from '@/object-record/record-filter/types/RecordFilter';
import {
  convertRecordFilterGroupToPredicateGroupManifest,
  convertRecordFilterToPredicateManifest,
} from '@/settings/roles/role-permissions/rule-conditions/utils/rowLevelPermissionPredicateConversion';

export const getRuleWithConditionFilters = ({
  rule: {
    predicates: previousPredicates,
    predicateGroups: previousPredicateGroups,
    unreadableFields,
    uneditableFields,
    ...rule
  },
  objectUniversalIdentifier,
  recordFilters,
  recordFilterGroups,
  fieldUniversalIdentifierById,
  filterableFieldMetadataItems,
}: {
  rule: RowLevelRecordsPermissionsManifest;
  objectUniversalIdentifier: string;
  recordFilters: RecordFilter[];
  recordFilterGroups: RecordFilterGroup[];
  fieldUniversalIdentifierById: Map<string, string>;
  filterableFieldMetadataItems: Pick<
    FieldMetadataItem,
    'universalIdentifier'
  >[];
}): RowLevelRecordsPermissionsManifest => {
  const filterableFieldUniversalIdentifiers = filterableFieldMetadataItems.map(
    ({ universalIdentifier }) => universalIdentifier,
  );
  const ruleReference = {
    objectUniversalIdentifier,
    rowLevelPermissionRuleUniversalIdentifier: rule.universalIdentifier,
  };
  const recordFilterRelationPairs = new Set(
    recordFilters.map((filter) => {
      const relationFieldUniversalIdentifier =
        fieldUniversalIdentifierById.get(filter.fieldMetadataId) ??
        filter.fieldMetadataId;
      const targetFieldMetadataId =
        filter.relationTargetFieldMetadataId ?? filter.fieldMetadataId;
      const fieldUniversalIdentifier =
        fieldUniversalIdentifierById.get(targetFieldMetadataId) ??
        targetFieldMetadataId;

      return `${relationFieldUniversalIdentifier}::${fieldUniversalIdentifier}`;
    }),
  );
  const predicatesNotManagedByFilters = flattenRowLevelPermissionRuleManifests({
    rules: [
      {
        ...rule,
        objectUniversalIdentifier,
        predicates: previousPredicates,
        predicateGroups: previousPredicateGroups,
      },
    ],
  }).predicates.filter(
    ({ fieldUniversalIdentifier, relationFieldUniversalIdentifier }) =>
      isDefined(relationFieldUniversalIdentifier)
        ? !recordFilterRelationPairs.has(
            `${relationFieldUniversalIdentifier}::${fieldUniversalIdentifier}`,
          )
        : !filterableFieldUniversalIdentifiers.includes(
            fieldUniversalIdentifier,
          ),
  );

  const [
    {
      objectUniversalIdentifier: _objectUniversalIdentifier,
      ...ruleWithConditions
    },
  ] = nestRowLevelPermissionRuleManifests({
    rules: [{ ...rule, objectUniversalIdentifier }],
    predicateGroups: recordFilterGroups.map((filterGroup) =>
      convertRecordFilterGroupToPredicateGroupManifest({
        filterGroup,
        ...ruleReference,
      }),
    ),
    predicates: [
      ...predicatesNotManagedByFilters,
      ...recordFilters.map((filter) =>
        convertRecordFilterToPredicateManifest({
          filter,
          fieldUniversalIdentifierById,
          ...ruleReference,
        }),
      ),
    ],
  }).rules;

  return {
    ...ruleWithConditions,
    // The field restrictions of a rule are stored on its predicate group
    ...(isNonEmptyArray(recordFilterGroups) && {
      unreadableFields,
      uneditableFields,
    }),
  };
};

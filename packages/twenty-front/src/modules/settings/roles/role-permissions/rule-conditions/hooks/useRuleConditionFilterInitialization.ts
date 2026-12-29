/* @license Enterprise */

import { useEffect, useMemo, useState } from 'react';
import { isDefined } from 'twenty-shared/utils';

import { fieldMetadataItemByIdMapSelector } from '@/object-metadata/states/fieldMetadataItemByIdMapSelector';
import { objectMetadataItemsByIdMapSelector } from '@/object-metadata/states/objectMetadataItemsByIdMapSelector';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type RecordFilterGroup } from '@/object-record/record-filter-group/types/RecordFilterGroup';
import { type RecordFilter } from '@/object-record/record-filter/types/RecordFilter';
import { isRuleConditionRelationPredicateManagedByFilters } from '@/settings/roles/role-permissions/rule-conditions/utils/getRuleConditionRelationTargetFields';
import {
  convertPredicateGroupToRecordFilterGroup,
  convertPredicateToRecordFilter,
} from '@/settings/roles/role-permissions/rule-conditions/utils/rowLevelPermissionPredicateConversion';
import { type RoleWithPartialMembers } from '@/settings/roles/types/RoleWithPartialMembers';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type UseRuleConditionFilterInitializationProps = {
  roleId: string;
  rowLevelPermissionRuleId: string;
  settingsDraftRole: RoleWithPartialMembers;
  objectMetadataItem: Pick<EnrichedObjectMetadataItem, 'readableFields'>;
  filterableFieldMetadataItems: FieldMetadataItem[];
  setCurrentRecordFilters: (filters: RecordFilter[]) => void;
  setCurrentRecordFilterGroups: (groups: RecordFilterGroup[]) => void;
  setRecordFilterUsedInAdvancedFilterDropdownRow: (
    filter: RecordFilter,
  ) => void;
};

export const useRuleConditionFilterInitialization = ({
  roleId,
  rowLevelPermissionRuleId,
  settingsDraftRole,
  objectMetadataItem,
  filterableFieldMetadataItems,
  setCurrentRecordFilters,
  setCurrentRecordFilterGroups,
  setRecordFilterUsedInAdvancedFilterDropdownRow,
}: UseRuleConditionFilterInitializationProps) => {
  const [hasInitialized, setHasInitialized] = useState(false);
  const [lastInitializedRoleId, setLastInitializedRoleId] =
    useState<string>('');
  const [
    lastInitializedRowLevelPermissionRuleId,
    setLastInitializedRowLevelPermissionRuleId,
  ] = useState<string>('');
  const fieldMetadataItemByIdMap = useAtomStateValue(
    fieldMetadataItemByIdMapSelector,
  );
  const objectMetadataItemsByIdMap = useAtomStateValue(
    objectMetadataItemsByIdMapSelector,
  );

  const initialFilters = useMemo(() => {
    const predicates = settingsDraftRole.rowLevelPermissionPredicates ?? [];
    const rulePredicates = predicates.filter(
      (predicate) =>
        predicate.rowLevelPermissionRuleId === rowLevelPermissionRuleId,
    );

    return rulePredicates
      .map((predicate) => {
        if (isDefined(predicate.relationFieldMetadataId)) {
          if (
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
            fieldMetadataItemByIdMap.get(predicate.fieldMetadataId),
            fieldMetadataItemByIdMap.get(predicate.relationFieldMetadataId),
          );
        }

        const fieldMetadataItem = filterableFieldMetadataItems.find(
          (fieldMetadataItemToFind) =>
            fieldMetadataItemToFind.id === predicate.fieldMetadataId,
        );
        return convertPredicateToRecordFilter(predicate, fieldMetadataItem);
      })
      .filter(isDefined);
  }, [
    settingsDraftRole.rowLevelPermissionPredicates,
    rowLevelPermissionRuleId,
    filterableFieldMetadataItems,
    objectMetadataItem,
    objectMetadataItemsByIdMap,
    fieldMetadataItemByIdMap,
  ]);

  const initialFilterGroups = useMemo(
    () =>
      (settingsDraftRole.rowLevelPermissionPredicateGroups ?? [])
        .filter(
          (group) =>
            group.rowLevelPermissionRuleId === rowLevelPermissionRuleId,
        )
        .map(convertPredicateGroupToRecordFilterGroup),
    [
      settingsDraftRole.rowLevelPermissionPredicateGroups,
      rowLevelPermissionRuleId,
    ],
  );

  useEffect(() => {
    const isRoleOrRuleChanged =
      lastInitializedRoleId !== roleId ||
      lastInitializedRowLevelPermissionRuleId !== rowLevelPermissionRuleId;

    const isDraftRolePopulated = settingsDraftRole.id === roleId;

    const shouldInitialize =
      isDraftRolePopulated && (isRoleOrRuleChanged || !hasInitialized);

    if (shouldInitialize) {
      setCurrentRecordFilters(initialFilters);
      setCurrentRecordFilterGroups(initialFilterGroups);

      for (const filter of initialFilters) {
        setRecordFilterUsedInAdvancedFilterDropdownRow(filter);
      }

      setHasInitialized(true);
      setLastInitializedRoleId(roleId);
      setLastInitializedRowLevelPermissionRuleId(rowLevelPermissionRuleId);
    }
  }, [
    roleId,
    rowLevelPermissionRuleId,
    settingsDraftRole.id,
    initialFilters,
    initialFilterGroups,
    hasInitialized,
    lastInitializedRoleId,
    lastInitializedRowLevelPermissionRuleId,
    setCurrentRecordFilters,
    setCurrentRecordFilterGroups,
    setRecordFilterUsedInAdvancedFilterDropdownRow,
  ]);

  return {
    hasInitialized,
  };
};

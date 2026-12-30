/* @license Enterprise */

import { isNonEmptyString } from '@sniptt/guards';
import { useEffect, useMemo, useState } from 'react';

import { fieldMetadataItemByIdMapSelector } from '@/object-metadata/states/fieldMetadataItemByIdMapSelector';
import { objectMetadataItemsByIdMapSelector } from '@/object-metadata/states/objectMetadataItemsByIdMapSelector';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type RecordFilterGroup } from '@/object-record/record-filter-group/types/RecordFilterGroup';
import { type RecordFilter } from '@/object-record/record-filter/types/RecordFilter';
import { getRoleRule } from '@/settings/roles/role-permissions/object-overrides/utils/getRoleRule';
import { getRuleConditionFilters } from '@/settings/roles/role-permissions/rule-conditions/utils/getRuleConditionFilters';
import { fieldMetadataIdByUniversalIdentifierSelector } from '@/object-metadata/states/fieldMetadataIdByUniversalIdentifierSelector';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { type RoleManifest } from 'twenty-shared/application';

type UseRuleConditionFilterInitializationProps = {
  roleId: string;
  rowLevelPermissionRuleId: string;
  objectUniversalIdentifier: string;
  settingsDraftRole: RoleManifest;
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
  objectUniversalIdentifier,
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

  const fieldMetadataIdByUniversalIdentifier = useAtomStateValue(
    fieldMetadataIdByUniversalIdentifierSelector,
  );
  const fieldMetadataItemByIdMap = useAtomStateValue(
    fieldMetadataItemByIdMapSelector,
  );
  const objectMetadataItemsByIdMap = useAtomStateValue(
    objectMetadataItemsByIdMapSelector,
  );

  const rule = getRoleRule({
    role: settingsDraftRole,
    objectUniversalIdentifier,
    ruleUniversalIdentifier: rowLevelPermissionRuleId,
  });

  const {
    recordFilters: initialFilters,
    recordFilterGroups: initialFilterGroups,
  } = useMemo(
    () =>
      getRuleConditionFilters({
        rule,
        objectUniversalIdentifier,
        fieldMetadataIdByUniversalIdentifier,
        filterableFieldMetadataItems,
        objectMetadataItem,
        fieldMetadataItemByIdMap,
        objectMetadataItemsByIdMap,
      }),
    [
      rule,
      objectUniversalIdentifier,
      fieldMetadataIdByUniversalIdentifier,
      filterableFieldMetadataItems,
      objectMetadataItem,
      fieldMetadataItemByIdMap,
      objectMetadataItemsByIdMap,
    ],
  );

  // The id of a role differs from its universal identifier, so only an empty draft is recognizable
  const isDraftRolePopulated = isNonEmptyString(
    settingsDraftRole.universalIdentifier,
  );

  useEffect(() => {
    const isRoleOrRuleChanged =
      lastInitializedRoleId !== roleId ||
      lastInitializedRowLevelPermissionRuleId !== rowLevelPermissionRuleId;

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
    isDraftRolePopulated,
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

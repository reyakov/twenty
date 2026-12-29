/* @license Enterprise */

import { useLingui } from '@lingui/react/macro';
import { Dropdown } from 'twenty-ui/components/navigation';
import { useIcons } from 'twenty-ui/icon/provider';

import { objectMetadataItemsByIdMapSelector } from '@/object-metadata/states/objectMetadataItemsByIdMapSelector';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { useApplyAdvancedFilterRelationTargetField } from '@/object-record/advanced-filter/hooks/useApplyAdvancedFilterRelationTargetField';
import { usePushFocusForLeafFieldValuePicker } from '@/object-record/advanced-filter/hooks/usePushFocusForLeafFieldValuePicker';
import { getRuleConditionRelationTargetFields } from '@/settings/roles/role-permissions/rule-conditions/utils/getRuleConditionRelationTargetFields';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';

type SettingsRoleRuleConditionRelationTargetFieldSelectMenuProps = {
  recordFilterId: string;
  sourceFieldMetadataItem: FieldMetadataItem;
};

export const SettingsRoleRuleConditionRelationTargetFieldSelectMenu = ({
  recordFilterId,
  sourceFieldMetadataItem,
}: SettingsRoleRuleConditionRelationTargetFieldSelectMenuProps) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const objectMetadataItemsByIdMap = useAtomStateValue(
    objectMetadataItemsByIdMapSelector,
  );
  const { applyAdvancedFilterRelationTargetField } =
    useApplyAdvancedFilterRelationTargetField();
  const { pushFocusForLeafFieldValuePicker } =
    usePushFocusForLeafFieldValuePicker();

  const relationTargetFields = getRuleConditionRelationTargetFields({
    sourceFieldMetadataItem,
    objectMetadataItemsByIdMap,
  });

  const handleSelectTargetField = (
    relationTargetFieldMetadataItem: FieldMetadataItem,
  ) => {
    applyAdvancedFilterRelationTargetField({
      sourceFieldMetadataItem,
      relationTargetFieldMetadataItem,
      recordFilterId,
    });
    pushFocusForLeafFieldValuePicker(relationTargetFieldMetadataItem);
  };

  return (
    <>
      <Dropdown.Back
        aria-label={t`${sourceFieldMetadataItem.label}, back to fields`}
      >
        {sourceFieldMetadataItem.label}
      </Dropdown.Back>
      <Dropdown.Section>
        {relationTargetFields.map((relationTargetFieldMetadataItem) => (
          <Dropdown.ActionItem
            key={relationTargetFieldMetadataItem.id}
            onClick={() =>
              handleSelectTargetField(relationTargetFieldMetadataItem)
            }
            startIcon={
              <SelectOptionIcon
                Icon={getIcon(relationTargetFieldMetadataItem.icon)}
              />
            }
          >
            {relationTargetFieldMetadataItem.label}
          </Dropdown.ActionItem>
        ))}
      </Dropdown.Section>
    </>
  );
};

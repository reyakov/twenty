import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { filterUserFacingFieldMetadataItems } from '@/object-metadata/utils/filterUserFacingFieldMetadataItems';
import { useUpsertFieldPermissionInDraftRole } from '@/settings/roles/role-permissions/field-permissions/hooks/useUpsertFieldPermissionInDraftRole';
import { getFieldPermissionWithCreatorRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { MultiSelectControl } from '@/ui/input/components/MultiSelectControl';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyArray } from '@sniptt/guards';
import { useState } from 'react';
import { isDefined } from 'twenty-shared/utils';
import { Dropdown } from 'twenty-ui/components/navigation';
import { IconUser } from 'twenty-ui/icon';
import { useIcons } from 'twenty-ui/icon/provider';
import { v4 } from 'uuid';
import { type FieldPermission } from '~/generated-metadata/graphql';

type SettingsRolePermissionsObjectOwnedFieldsSelectProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  disabled?: boolean;
};

export const SettingsRolePermissionsObjectOwnedFieldsSelect = ({
  roleId,
  objectMetadataItem,
  disabled = false,
}: SettingsRolePermissionsObjectOwnedFieldsSelectProps) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const [searchInputValue, setSearchInputValue] = useState('');

  const settingsDraftRole = useAtomFamilyStateValue(
    settingsDraftRoleFamilyState,
    roleId,
  );

  const { upsertFieldPermissionInDraftRole } =
    useUpsertFieldPermissionInDraftRole(roleId);

  const getFieldPermission = (
    fieldMetadataId: string,
  ): FieldPermission | undefined =>
    settingsDraftRole.fieldPermissions?.find(
      (fieldPermission) =>
        fieldPermission.fieldMetadataId === fieldMetadataId &&
        !isDefined(fieldPermission.rowLevelPermissionPredicateGroupId),
    );

  // A hidden field cannot be conditionally visible, so only readable fields are offered
  const selectableFieldMetadataItems = objectMetadataItem.fields
    .filter(filterUserFacingFieldMetadataItems)
    .filter(
      (field) =>
        field.id !== objectMetadataItem.labelIdentifierFieldMetadataId &&
        getFieldPermission(field.id)?.canReadFieldValue !== false,
    )
    .sort((fieldA, fieldB) => fieldA.label.localeCompare(fieldB.label));

  const ownedFieldIds = selectableFieldMetadataItems
    .filter(
      (field) =>
        getFieldPermission(field.id)?.restrictFieldValueToCreator === true,
    )
    .map((field) => field.id);

  const setFieldOwned = ({
    fieldMetadataId,
    isOwned,
  }: {
    fieldMetadataId: string;
    isOwned: boolean;
  }) => {
    const fieldPermission: FieldPermission = getFieldPermission(
      fieldMetadataId,
    ) ?? {
      id: v4(),
      fieldMetadataId,
      objectMetadataId: objectMetadataItem.id,
      roleId,
    };

    upsertFieldPermissionInDraftRole(
      getFieldPermissionWithCreatorRestriction({ fieldPermission, isOwned }),
    );
  };

  const handleOwnedFieldIdsChange = (nextOwnedFieldIds: string[]) => {
    for (const field of selectableFieldMetadataItems) {
      const isOwned = nextOwnedFieldIds.includes(field.id);

      if (isOwned !== ownedFieldIds.includes(field.id)) {
        setFieldOwned({ fieldMetadataId: field.id, isOwned });
      }
    }
  };

  const matchingFieldMetadataItems = selectableFieldMetadataItems.filter(
    (field) =>
      field.label.toLowerCase().includes(searchInputValue.toLowerCase()),
  );

  const selectControl = (
    <MultiSelectControl
      selectedOptions={[]}
      fixedIcon={IconUser}
      fixedText={
        ownedFieldIds.length === 0
          ? t`Own records only`
          : t`${ownedFieldIds.length} of ${selectableFieldMetadataItems.length} fields`
      }
      isDisabled={disabled}
      selectSizeVariant="small"
    />
  );

  if (disabled) {
    return selectControl;
  }

  return (
    <DropdownRoot
      dropdownId={`settings-role-object-owned-fields-${objectMetadataItem.id}`}
      type="picker"
      onOpenChange={(open) => {
        if (!open) {
          setSearchInputValue('');
        }
      }}
    >
      <Dropdown.Trigger render={<div />} nativeButton={false}>
        {selectControl}
      </Dropdown.Trigger>
      <DropdownContent
        width={GenericDropdownContentWidth.ExtraLarge}
        align="end"
        aria-label={t`Own records only`}
      >
        <Dropdown.Search
          value={searchInputValue}
          onValueChange={setSearchInputValue}
          placeholder={t`Search fields`}
          aria-label={t`Search fields`}
        />
        <Dropdown.Separator />
        {isNonEmptyArray(matchingFieldMetadataItems) ? (
          <Dropdown.SelectionGroup
            aria-label={t`Fields visible only on own records`}
            multiple
            value={ownedFieldIds}
            onValueChange={handleOwnedFieldIdsChange}
          >
            <Dropdown.Section scrollable>
              {matchingFieldMetadataItems.map((field) => (
                <Dropdown.OptionItem
                  key={field.id}
                  value={field.id}
                  description={t`Field values are visible only on records created by the viewer`}
                  startIcon={<SelectOptionIcon Icon={getIcon(field.icon)} />}
                >
                  {field.label}
                </Dropdown.OptionItem>
              ))}
            </Dropdown.Section>
          </Dropdown.SelectionGroup>
        ) : (
          <Dropdown.Empty>{t`No fields found`}</Dropdown.Empty>
        )}
      </DropdownContent>
    </DropdownRoot>
  );
};

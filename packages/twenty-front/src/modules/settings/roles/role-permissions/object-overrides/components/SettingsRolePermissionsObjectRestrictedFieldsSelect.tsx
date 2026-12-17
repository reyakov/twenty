import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { filterUserFacingFieldMetadataItems } from '@/object-metadata/utils/filterUserFacingFieldMetadataItems';
import {
  type FieldRestriction,
  getFieldPermissionWithRestriction,
} from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { useUpsertFieldPermissionInDraftRole } from '@/settings/roles/role-permissions/field-permissions/hooks/useUpsertFieldPermissionInDraftRole';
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
import { IconUser, IconUsers } from 'twenty-ui/icon';
import { useIcons } from 'twenty-ui/icon/provider';
import { v4 } from 'uuid';
import { type FieldPermission } from '~/generated-metadata/graphql';

type SettingsRolePermissionsObjectRestrictedFieldsSelectProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  restriction: FieldRestriction;
  disabled?: boolean;
};

export const SettingsRolePermissionsObjectRestrictedFieldsSelect = ({
  roleId,
  objectMetadataItem,
  restriction,
  disabled = false,
}: SettingsRolePermissionsObjectRestrictedFieldsSelectProps) => {
  const { t } = useLingui();
  const { getIcon } = useIcons();
  const [searchInputValue, setSearchInputValue] = useState('');
  const isOwnerRestriction = restriction === 'owner';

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

  const isFieldRestricted = (fieldMetadataId: string): boolean =>
    getFieldPermission(fieldMetadataId)?.[
      isOwnerRestriction
        ? 'restrictFieldValueToOwner'
        : 'restrictFieldValueToOwnerAndSupporter'
    ] === true;

  const isFieldHeldByOtherRestriction = (fieldMetadataId: string): boolean =>
    isOwnerRestriction
      ? getFieldPermission(fieldMetadataId)
          ?.restrictFieldValueToOwnerAndSupporter === true
      : getFieldPermission(fieldMetadataId)?.restrictFieldValueToOwner === true;

  // A hidden field cannot be conditionally visible, so only readable fields are offered
  const selectableFieldMetadataItems = objectMetadataItem.fields
    .filter(filterUserFacingFieldMetadataItems)
    .filter(
      (field) =>
        field.id !== objectMetadataItem.labelIdentifierFieldMetadataId &&
        getFieldPermission(field.id)?.canReadFieldValue !== false &&
        !isFieldHeldByOtherRestriction(field.id),
    )
    .sort((fieldA, fieldB) => fieldA.label.localeCompare(fieldB.label));

  const restrictedFieldIds = selectableFieldMetadataItems
    .filter(({ id }) => isFieldRestricted(id))
    .map(({ id }) => id);

  const setFieldRestricted = ({
    fieldMetadataId,
    isRestricted,
  }: {
    fieldMetadataId: string;
    isRestricted: boolean;
  }) => {
    upsertFieldPermissionInDraftRole(
      getFieldPermissionWithRestriction({
        fieldPermission: getFieldPermission(fieldMetadataId) ?? {
          id: v4(),
          fieldMetadataId,
          objectMetadataId: objectMetadataItem.id,
          roleId,
        },
        restriction,
        isRestricted,
      }),
    );
  };

  const handleRestrictedFieldIdsChange = (nextRestrictedFieldIds: string[]) => {
    for (const field of selectableFieldMetadataItems) {
      const isRestricted = nextRestrictedFieldIds.includes(field.id);

      if (isRestricted !== restrictedFieldIds.includes(field.id)) {
        setFieldRestricted({ fieldMetadataId: field.id, isRestricted });
      }
    }
  };

  const matchingFieldMetadataItems = selectableFieldMetadataItems.filter(
    (field) =>
      field.label.toLowerCase().includes(searchInputValue.toLowerCase()),
  );
  const label = isOwnerRestriction ? t`Only own` : t`Only owner and supporter`;

  const selectControl = (
    <MultiSelectControl
      selectedOptions={[]}
      fixedIcon={isOwnerRestriction ? IconUser : IconUsers}
      fixedText={
        restrictedFieldIds.length === 0
          ? label
          : t`${restrictedFieldIds.length} of ${selectableFieldMetadataItems.length} fields`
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
      dropdownId={`settings-role-object-${restriction}-fields-${objectMetadataItem.id}`}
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
        aria-label={label}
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
            aria-label={
              isOwnerRestriction
                ? t`Fields only the owner can see`
                : t`Fields only the owner and supporters can see`
            }
            multiple
            value={restrictedFieldIds}
            onValueChange={handleRestrictedFieldIdsChange}
          >
            <Dropdown.Section scrollable>
              {matchingFieldMetadataItems.map((field) => (
                <Dropdown.OptionItem
                  key={field.id}
                  value={field.id}
                  description={
                    isOwnerRestriction
                      ? t`Can be seen only on records owned by the viewer`
                      : t`Can be seen on records owned by the viewer or where the viewer is a supporter`
                  }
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

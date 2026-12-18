import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { filterUserFacingFieldMetadataItems } from '@/object-metadata/utils/filterUserFacingFieldMetadataItems';
import {
  type FieldRestriction,
  FIELD_RESTRICTIONS,
  FIELD_RESTRICTION_FLAG,
  getFieldPermissionWithRestriction,
} from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import {
  isFieldAvailableForFieldRestriction,
  isFieldHeldByOtherFieldRestriction,
} from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';
import { useUpsertFieldPermissionInDraftRole } from '@/settings/roles/role-permissions/field-permissions/hooks/useUpsertFieldPermissionInDraftRole';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { MultiSelectControl } from '@/ui/input/components/MultiSelectControl';
import { SelectOptionIcon } from '@/ui/input/components/SelectOptionIcon';
import { DropdownContent } from '@/ui/layout/dropdown/components/DropdownContent';
import { DropdownRoot } from '@/ui/layout/dropdown/components/DropdownRoot';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { isNonEmptyArray } from '@sniptt/guards';
import { useState } from 'react';
import { SegmentedControl } from 'twenty-ui/components/input';
import { Dropdown } from 'twenty-ui/components/navigation';
import { type IconComponent, IconUser, IconUsers } from 'twenty-ui/icon';
import { useIcons } from 'twenty-ui/icon/provider';
import { Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables } from 'twenty-ui/theme';
import { isDefined } from 'twenty-shared/utils';
import { v4 } from 'uuid';
import { type FieldPermission } from '~/generated-metadata/graphql';

const RESTRICTION_ICON: Record<FieldRestriction, IconComponent> = {
  owner: IconUser,
  ownerAndSupporter: IconUsers,
};

const StyledVisibilityOptions = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${themeCssVariables.spacing[1]};
  padding-block: ${themeCssVariables.spacing[1]};
  width: 100%;
`;

type SettingsRolePermissionsObjectFieldVisibilitySelectProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  disabled?: boolean;
};

export const SettingsRolePermissionsObjectFieldVisibilitySelect = ({
  roleId,
  objectMetadataItem,
  disabled = false,
}: SettingsRolePermissionsObjectFieldVisibilitySelectProps) => {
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

  const isFieldRestricted = (
    fieldRestriction: FieldRestriction,
    fieldMetadataId: string,
  ): boolean =>
    getFieldPermission(fieldMetadataId)?.[
      FIELD_RESTRICTION_FLAG[fieldRestriction]
    ] === true;

  const hasRestrictedFields = (fieldRestriction: FieldRestriction) =>
    objectMetadataItem.fields.some((field) =>
      isFieldRestricted(fieldRestriction, field.id),
    );

  // Opens on the option that already holds fields
  const [restriction, setRestriction] = useState<FieldRestriction>(() =>
    hasRestrictedFields('ownerAndSupporter') && !hasRestrictedFields('owner')
      ? 'ownerAndSupporter'
      : 'owner',
  );
  const isOwnerRestriction = restriction === 'owner';

  const availableFieldMetadataItems = objectMetadataItem.fields
    .filter(filterUserFacingFieldMetadataItems)
    .filter((field) =>
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: field.id,
        fieldPermission: getFieldPermission(field.id),
        labelIdentifierFieldMetadataId:
          objectMetadataItem.labelIdentifierFieldMetadataId,
      }),
    )
    .sort((fieldA, fieldB) => fieldA.label.localeCompare(fieldB.label));

  const selectableFieldMetadataItems = availableFieldMetadataItems.filter(
    (field) =>
      !isFieldHeldByOtherFieldRestriction({
        fieldPermission: getFieldPermission(field.id),
        restriction,
      }),
  );

  const restrictedFieldIds = selectableFieldMetadataItems
    .filter(({ id }) => isFieldRestricted(restriction, id))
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

  const label = isOwnerRestriction ? t`Owner` : t`Owner and supporter`;

  const selectControl = (
    <MultiSelectControl
      selectedOptions={[]}
      fixedIcon={RESTRICTION_ICON[restriction]}
      fixedText={
        restrictedFieldIds.length === 0
          ? label
          : t`${label} · ${restrictedFieldIds.length} of ${availableFieldMetadataItems.length} fields`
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
      dropdownId={`settings-role-object-field-visibility-${objectMetadataItem.id}`}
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
        width={GenericDropdownContentWidth.ExtraExtraLarge}
        align="end"
        aria-label={t`Visibility`}
      >
        <Dropdown.Header>
          <StyledVisibilityOptions>
            <SegmentedControl
              fullWidth
              size="sm"
              aria-label={t`Who can see the fields`}
              options={FIELD_RESTRICTIONS.map((option) => ({
                value: option,
                label: option === 'owner' ? t`Owner` : t`Owner and supporter`,
              }))}
              value={restriction}
              onValueChange={setRestriction}
            />
            <Text size="sm" color="tertiary">
              {isOwnerRestriction
                ? t`Only the record owner can see them`
                : t`Only the record owner and its supporters can see them`}
            </Text>
          </StyledVisibilityOptions>
        </Dropdown.Header>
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

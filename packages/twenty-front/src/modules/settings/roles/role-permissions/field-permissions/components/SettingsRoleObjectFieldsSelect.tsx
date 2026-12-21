import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsRoleFieldsSelect } from '@/settings/roles/role-permissions/field-permissions/components/SettingsRoleFieldsSelect';
import { useUpsertFieldPermissionInDraftRole } from '@/settings/roles/role-permissions/field-permissions/hooks/useUpsertFieldPermissionInDraftRole';
import { type SettingsRoleFieldsSelectMode } from '@/settings/roles/role-permissions/field-permissions/types/SettingsRoleFieldsSelectMode';
import {
  type FieldRestriction,
  getFieldPermissionWithAllowedChange,
  getFieldPermissionWithRestrictionChoice,
} from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { getObjectFieldsSelectState } from '@/settings/roles/role-permissions/field-permissions/utils/getObjectFieldsSelectState';
import { isFieldAvailableForFieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { isDefined } from 'twenty-shared/utils';
import { v4 } from 'uuid';

type SettingsRoleObjectFieldsSelectProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  mode: SettingsRoleFieldsSelectMode;
  disabled: boolean;
};

export const SettingsRoleObjectFieldsSelect = ({
  roleId,
  objectMetadataItem,
  mode,
  disabled,
}: SettingsRoleObjectFieldsSelectProps) => {
  const settingsDraftRole = useAtomFamilyStateValue(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const { upsertFieldPermissionInDraftRole } =
    useUpsertFieldPermissionInDraftRole(roleId);

  const fieldPermissions = settingsDraftRole.fieldPermissions ?? [];

  const fieldsSelectState = getObjectFieldsSelectState({
    objectMetadataItem,
    fieldPermissions,
    mode,
  });

  const getFieldPermission = (fieldMetadataId: string) =>
    fieldPermissions.find(
      (fieldPermission) =>
        fieldPermission.fieldMetadataId === fieldMetadataId &&
        !isDefined(fieldPermission.rowLevelPermissionPredicateGroupId),
    );

  const getFieldRestriction = (
    fieldMetadataId: string,
  ): FieldRestriction | null => {
    const fieldPermission = getFieldPermission(fieldMetadataId);

    if (fieldPermission?.restrictFieldValueToOwner === true) {
      return 'owner';
    }

    if (fieldPermission?.restrictFieldValueToOwnerAndSupporter === true) {
      return 'ownerAndSupporter';
    }

    return null;
  };

  const restrictableFieldIds = new Set(
    fieldsSelectState.fieldMetadataItems
      .filter((field) =>
        isFieldAvailableForFieldRestriction({
          fieldMetadataId: field.id,
          isSystem: field.isSystem === true,
          fieldPermission: getFieldPermission(field.id),
          labelIdentifierFieldMetadataId:
            objectMetadataItem.labelIdentifierFieldMetadataId,
        }),
      )
      .map((field) => field.id),
  );

  const fieldRestrictionByFieldId = Object.fromEntries(
    fieldsSelectState.fieldMetadataItems.map((field) => [
      field.id,
      getFieldRestriction(field.id),
    ]),
  ) as Record<string, FieldRestriction | null>;

  const restrictedFieldCount = fieldsSelectState.fieldMetadataItems.filter(
    (field) =>
      restrictableFieldIds.has(field.id) &&
      isDefined(fieldRestrictionByFieldId[field.id]),
  ).length;

  const handleFieldAllowedChange = ({
    fieldMetadataId,
    isAllowed,
  }: {
    fieldMetadataId: string;
    isAllowed: boolean;
  }) => {
    upsertFieldPermissionInDraftRole(
      getFieldPermissionWithAllowedChange({
        fieldPermission: getFieldPermission(fieldMetadataId) ?? {
          id: v4(),
          fieldMetadataId,
          objectMetadataId: objectMetadataItem.id,
          roleId,
        },
        mode,
        isAllowed,
      }),
    );
  };

  const handleFieldRestrictionChange = ({
    fieldMetadataId,
    restriction,
  }: {
    fieldMetadataId: string;
    restriction: FieldRestriction | null;
  }) => {
    upsertFieldPermissionInDraftRole(
      getFieldPermissionWithRestrictionChoice({
        fieldPermission: getFieldPermission(fieldMetadataId) ?? {
          id: v4(),
          fieldMetadataId,
          objectMetadataId: objectMetadataItem.id,
          roleId,
        },
        restriction,
      }),
    );
  };

  return (
    <SettingsRoleFieldsSelect
      fieldMetadataItems={fieldsSelectState.fieldMetadataItems}
      allowedFieldIds={fieldsSelectState.allowedFieldIds}
      lockedReasonByFieldId={fieldsSelectState.lockedReasonByFieldId}
      dropdownId={`settings-role-object-fields-${mode}-${objectMetadataItem.id}`}
      mode={mode}
      disabled={disabled}
      onFieldAllowedChange={handleFieldAllowedChange}
      fieldRestrictionByFieldId={fieldRestrictionByFieldId}
      restrictableFieldIds={restrictableFieldIds}
      onFieldRestrictionChange={handleFieldRestrictionChange}
      restrictedFieldCount={restrictedFieldCount}
    />
  );
};

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsRoleFieldsSelect } from '@/settings/roles/role-permissions/field-permissions/components/SettingsRoleFieldsSelect';
import { useSetObjectFieldAllowedInDraftRole } from '@/settings/roles/role-permissions/field-permissions/hooks/useSetObjectFieldAllowedInDraftRole';
import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/types/FieldRestriction';
import { type SettingsRoleFieldsSelectMode } from '@/settings/roles/role-permissions/field-permissions/types/SettingsRoleFieldsSelectMode';
import { getObjectFieldsSelectState } from '@/settings/roles/role-permissions/field-permissions/utils/getObjectFieldsSelectState';
import { isFieldAvailableForFieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';
import { getObjectRecordsPermissions } from '@/settings/roles/role-permissions/object-overrides/utils/getObjectRecordsPermissions';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { isDefined } from 'twenty-shared/utils';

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
  const {
    setObjectFieldAllowedInDraftRole,
    setObjectFieldOwnerRestrictionInDraftRole,
  } = useSetObjectFieldAllowedInDraftRole(roleId);

  const objectRecordsPermissions = getObjectRecordsPermissions({
    role: settingsDraftRole,
    objectUniversalIdentifier: objectMetadataItem.universalIdentifier,
  });
  const fieldsSelectState = getObjectFieldsSelectState({
    objectMetadataItem,
    fieldRestrictions: objectRecordsPermissions,
    mode,
  });

  const fieldRestrictionByFieldId = Object.fromEntries(
    fieldsSelectState.fieldMetadataItems.map((field) => [
      field.id,
      objectRecordsPermissions?.ownerRestrictedFields?.includes(
        field.universalIdentifier,
      )
        ? ('owner' as FieldRestriction)
        : null,
    ]),
  ) as Record<string, FieldRestriction | null>;

  const restrictableFieldIds = new Set(
    fieldsSelectState.fieldMetadataItems
      .filter((field) =>
        isFieldAvailableForFieldRestriction({
          fieldMetadataId: field.id,
          fieldUniversalIdentifier: field.universalIdentifier,
          isSystem: field.isSystem === true,
          fieldRestrictions: objectRecordsPermissions,
          labelIdentifierFieldMetadataId:
            objectMetadataItem.labelIdentifierFieldMetadataId,
        }),
      )
      .map((field) => field.id),
  );

  const restrictedFieldCount = fieldsSelectState.fieldMetadataItems.filter(
    (field) =>
      restrictableFieldIds.has(field.id) &&
      isDefined(fieldRestrictionByFieldId[field.id]),
  ).length;

  return (
    <SettingsRoleFieldsSelect
      fieldMetadataItems={fieldsSelectState.fieldMetadataItems}
      allowedFieldIds={fieldsSelectState.allowedFieldIds}
      lockedReasonByFieldId={fieldsSelectState.lockedReasonByFieldId}
      dropdownId={`settings-role-object-fields-${mode}-${objectMetadataItem.id}`}
      mode={mode}
      disabled={disabled}
      onFieldAllowedChange={({ fieldMetadataItem, isAllowed }) =>
        setObjectFieldAllowedInDraftRole({
          objectUniversalIdentifier: objectMetadataItem.universalIdentifier,
          fieldMetadataItem,
          mode,
          isAllowed,
        })
      }
      fieldRestrictionByFieldId={fieldRestrictionByFieldId}
      restrictableFieldIds={restrictableFieldIds}
      onFieldRestrictionChange={({ fieldMetadataId, restriction }) => {
        const field = fieldsSelectState.fieldMetadataItems.find(
          (fieldMetadataItem) => fieldMetadataItem.id === fieldMetadataId,
        );

        if (!isDefined(field)) {
          return;
        }

        setObjectFieldOwnerRestrictionInDraftRole({
          objectUniversalIdentifier: objectMetadataItem.universalIdentifier,
          fieldMetadataItem: field,
          restriction,
        });
      }}
      restrictedFieldCount={restrictedFieldCount}
    />
  );
};

import { fieldMetadataItemsSelector } from '@/metadata-store/states/fieldMetadataItemsSelector';
import { flatObjectMetadataItemsSelector } from '@/object-metadata/states/flatObjectMetadataItemsSelector';
import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type SettingsRoleFieldsSelectMode } from '@/settings/roles/role-permissions/field-permissions/types/SettingsRoleFieldsSelectMode';
import { findInverseObjectField } from '@/settings/roles/role-permissions/field-permissions/utils/findInverseObjectField';
import { getRoleWithObjectFieldAllowedChange } from '@/settings/roles/role-permissions/field-permissions/utils/getRoleWithObjectFieldAllowedChange';
import { getRoleWithOwnerFieldRestrictionChange } from '@/settings/roles/role-permissions/field-permissions/utils/getRoleWithOwnerFieldRestrictionChange';
import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/types/FieldRestriction';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useSetAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useSetAtomFamilyState';

export const useSetObjectFieldAllowedInDraftRole = (roleId: string) => {
  const setSettingsDraftRole = useSetAtomFamilyState(
    settingsDraftRoleFamilyState,
    roleId,
  );
  // The unfiltered metadata store: the inverse field may be one the current user cannot read
  const fieldMetadataItems = useAtomStateValue(fieldMetadataItemsSelector);
  const flatObjectMetadataItems = useAtomStateValue(
    flatObjectMetadataItemsSelector,
  );

  const setObjectFieldAllowedInDraftRole = ({
    objectUniversalIdentifier,
    fieldMetadataItem,
    mode,
    isAllowed,
  }: {
    objectUniversalIdentifier: string;
    fieldMetadataItem: Pick<
      FieldMetadataItem,
      'universalIdentifier' | 'type' | 'relation'
    >;
    mode: SettingsRoleFieldsSelectMode;
    isAllowed: boolean;
  }) =>
    setSettingsDraftRole((currentSettingsDraftRole) =>
      getRoleWithObjectFieldAllowedChange({
        role: currentSettingsDraftRole,
        objectField: {
          objectUniversalIdentifier,
          fieldUniversalIdentifier: fieldMetadataItem.universalIdentifier,
        },
        inverseObjectField: findInverseObjectField({
          fieldMetadataItem,
          fieldMetadataItems,
          objectMetadataItems: flatObjectMetadataItems,
        }),
        mode,
        isAllowed,
      }),
    );

  const setObjectFieldOwnerRestrictionInDraftRole = ({
    objectUniversalIdentifier,
    fieldMetadataItem,
    restriction,
  }: {
    objectUniversalIdentifier: string;
    fieldMetadataItem: Pick<FieldMetadataItem, 'universalIdentifier'>;
    restriction: FieldRestriction | null;
  }) =>
    setSettingsDraftRole((currentSettingsDraftRole) =>
      getRoleWithOwnerFieldRestrictionChange({
        role: currentSettingsDraftRole,
        objectUniversalIdentifier,
        fieldUniversalIdentifier: fieldMetadataItem.universalIdentifier,
        restriction,
      }),
    );

  return {
    setObjectFieldAllowedInDraftRole,
    setObjectFieldOwnerRestrictionInDraftRole,
  };
};

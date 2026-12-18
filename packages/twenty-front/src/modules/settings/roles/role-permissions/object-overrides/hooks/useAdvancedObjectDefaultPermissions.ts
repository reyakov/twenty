import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getAdvancedObjectIdsDifferingFromDefault } from '@/settings/roles/role-permissions/object-overrides/utils/getAdvancedObjectIdsDifferingFromDefault';
import { getRoleWithDefaultAdvancedObjectPermissions } from '@/settings/roles/role-permissions/object-overrides/utils/getRoleWithDefaultAdvancedObjectPermissions';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyState';

export const useAdvancedObjectDefaultPermissions = ({
  roleId,
  advancedObjectMetadataItems,
}: {
  roleId: string;
  advancedObjectMetadataItems: EnrichedObjectMetadataItem[];
}) => {
  const [settingsDraftRole, setSettingsDraftRole] = useAtomFamilyState(
    settingsDraftRoleFamilyState,
    roleId,
  );

  const canUseRowLevelPermissions = true;

  const advancedObjectIdsChangedFromDefault =
    getAdvancedObjectIdsDifferingFromDefault({
      role: settingsDraftRole,
      advancedObjectMetadataItems,
      canUseRowLevelPermissions,
    });

  const resetAdvancedObjectToDefault = (
    objectMetadataItem: EnrichedObjectMetadataItem,
  ) =>
    setSettingsDraftRole((currentSettingsDraftRole) =>
      getRoleWithDefaultAdvancedObjectPermissions({
        role: currentSettingsDraftRole,
        advancedObjectMetadataItems: [objectMetadataItem],
        canUseRowLevelPermissions,
      }),
    );

  return { advancedObjectIdsChangedFromDefault, resetAdvancedObjectToDefault };
};

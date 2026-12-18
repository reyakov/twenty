import { SettingsFormAi } from '@/settings-form-ai/components/SettingsFormAi';
import { useObjectMetadataItemsThatCanHavePermission } from '@/settings/roles/role-permissions/object-overrides/hooks/useObjectMetadataItemsThatCanHavePermission';
import { useActionRolePermissionFlagConfig } from '@/settings/roles/role-permissions/permission-flags/hooks/useActionRolePermissionFlagConfig';
import { useRolePermissionFlagConfig } from '@/settings/roles/role-permissions/permission-flags/hooks/useRolePermissionFlagConfig';
import { useSettingsRolePermissionFlagConfig } from '@/settings/roles/role-permissions/permission-flags/hooks/useSettingsRolePermissionFlagConfig';
import { buildRoleSettingsFormAiIntegration } from '@/settings/roles/role/utils/buildRoleSettingsFormAiIntegration';
import { getNewRoleWithUpdate } from '@/settings/roles/role/utils/getNewRoleWithUpdate';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useSetAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useSetAtomFamilyState';
import { useIsFeatureEnabled } from '@/workspace/hooks/useIsFeatureEnabled';
import { FeatureFlagKey } from '~/generated-metadata/graphql';

type SettingsRoleFormAiProps = {
  roleId: string;
  isCreateMode: boolean;
};

export const SettingsRoleFormAi = ({
  roleId,
  isCreateMode,
}: SettingsRoleFormAiProps) => {
  const settingsDraftRole = useAtomFamilyStateValue(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const setSettingsDraftRole = useSetAtomFamilyState(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const isAiChatInboxEnabled = useIsFeatureEnabled(
    FeatureFlagKey.IS_AI_CHAT_INBOX_ENABLED,
  );
  const canUseRowLevelPermissions = true;
  const {
    objectMetadataItemsThatCanHavePermission,
    advancedObjectMetadataItems,
  } = useObjectMetadataItemsThatCanHavePermission();
  const assignmentCapabilities = {
    canBeAssignedToUsers: settingsDraftRole.canBeAssignedToUsers,
    canBeAssignedToAgents: settingsDraftRole.canBeAssignedToAgents,
    canBeAssignedToApiKeys: settingsDraftRole.canBeAssignedToApiKeys,
  };
  const standardLayoutPermissionFlags = useSettingsRolePermissionFlagConfig({
    assignmentCapabilities,
  });
  const standardLogicPermissionFlags = useActionRolePermissionFlagConfig({
    assignmentCapabilities,
  });
  const layoutPermissionFlags = useRolePermissionFlagConfig({
    permissionType: 'settings',
    standardPermissionsConfig: standardLayoutPermissionFlags,
  });
  const logicPermissionFlags = useRolePermissionFlagConfig({
    permissionType: 'tool',
    standardPermissionsConfig: standardLogicPermissionFlags,
  });

  return (
    <SettingsFormAi
      integration={buildRoleSettingsFormAiIntegration({
        role: settingsDraftRole,
        isNewRole: isCreateMode,
        layoutPermissionFlags,
        logicPermissionFlags,
        objectMetadataItems: objectMetadataItemsThatCanHavePermission,
        isAiChatInboxEnabled,
        onUpdate: (update) =>
          setSettingsDraftRole((currentDraftRole) =>
            isCreateMode
              ? getNewRoleWithUpdate({
                  role: currentDraftRole,
                  update,
                  advancedObjectMetadataItems,
                  canUseRowLevelPermissions,
                })
              : { ...currentDraftRole, ...update },
          ),
      })}
    />
  );
};

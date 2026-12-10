import { SettingsOptionCardContentSwitch } from '@/settings/components/SettingsOptions/SettingsOptionCardContentSwitch';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useSetAtomFamilyState } from '@/ui/utilities/state/jotai/hooks/useSetAtomFamilyState';
import { useLingui } from '@lingui/react/macro';
import { Section } from 'twenty-ui/components/layout';
import { IconUsersGroup } from 'twenty-ui/icon';
import { Card } from 'twenty-ui/primitives/surfaces';

type SettingsRolePermissionsGroupSectionProps = {
  roleId: string;
  isEditable: boolean;
};

export const SettingsRolePermissionsGroupSection = ({
  roleId,
  isEditable,
}: SettingsRolePermissionsGroupSectionProps) => {
  const { t } = useLingui();
  const settingsDraftRole = useAtomFamilyStateValue(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const setSettingsDraftRole = useSetAtomFamilyState(
    settingsDraftRoleFamilyState,
    roleId,
  );
  const isRestrictedToGroup = settingsDraftRole.restrictRecordsToGroup === true;

  return (
    <Section.Root>
      <Section.Header
        title={t`Data visibility`}
        description={t`Limit the records members of this role can see`}
      />
      <Card.Root>
        <SettingsOptionCardContentSwitch
          Icon={IconUsersGroup}
          title={t`Group only`}
          description={t`Members in a group see only records created by members of their group. Members without a group see everything. API keys and agents with this role see no records.`}
          checked={isRestrictedToGroup}
          disabled={!isEditable}
          onChange={() => {
            setSettingsDraftRole({
              ...settingsDraftRole,
              restrictRecordsToGroup: isRestrictedToGroup ? null : true,
            });
          }}
        />
      </Card.Root>
    </Section.Root>
  );
};

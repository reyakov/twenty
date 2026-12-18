import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { Select } from '@/ui/input/components/Select';
import { GenericDropdownContentWidth } from '@/ui/layout/dropdown/constants/GenericDropdownContentWidth';
import { useLingui } from '@lingui/react/macro';
import { Tag } from 'twenty-ui/primitives/data-display';
import { type SelectOption } from 'twenty-ui/primitives/input';
import { IconUser, IconUsers } from 'twenty-ui/icon';
import { useTheme } from 'twenty-ui/theme';

type FieldRestrictionValue = FieldRestriction | 'everyone';

const RESTRICTION_ICON = {
  owner: IconUser,
  ownerAndSupporter: IconUsers,
} as const;

type SettingsRoleFieldRestrictionControlProps = {
  fieldId: string;
  fieldLabel: string;
  restriction: FieldRestriction | null;
  mode: 'read' | 'update';
  onChange?: (restriction: FieldRestriction | null) => void;
};

export const SettingsRoleFieldRestrictionControl = ({
  fieldId,
  fieldLabel,
  restriction,
  mode,
  onChange,
}: SettingsRoleFieldRestrictionControlProps) => {
  const { t } = useLingui();
  const theme = useTheme();

  if (mode === 'update') {
    if (restriction === null) {
      return null;
    }

    const Icon = RESTRICTION_ICON[restriction];

    return (
      <Tag
        color="gray"
        variant="soft"
        startIcon={<Icon size={theme.icon.size.sm} />}
      >
        {restriction === 'owner' ? t`Owner` : t`Owner and supporter`}
      </Tag>
    );
  }

  const options: SelectOption<FieldRestrictionValue>[] = [
    { value: 'everyone', label: t`Everyone` },
    { value: 'owner', label: t`Owner`, Icon: IconUser },
    {
      value: 'ownerAndSupporter',
      label: t`Owner and supporter`,
      Icon: IconUsers,
    },
  ];

  return (
    <Select
      dropdownId={`settings-role-field-restriction-${fieldId}`}
      ariaLabel={t`Who can see ${fieldLabel}`}
      value={restriction ?? 'everyone'}
      options={options}
      onChange={(value) => onChange?.(value === 'everyone' ? null : value)}
      selectSizeVariant="small"
      dropdownWidth={GenericDropdownContentWidth.Large}
      needIconCheck
    />
  );
};

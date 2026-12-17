import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { SettingsRolePermissionsObjectOverrideSelectContainer } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectOverrideSelectContainer';
import { SettingsRolePermissionsObjectRestrictedFieldsSelect } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectRestrictedFieldsSelect';
import { OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS } from '@/settings/roles/role-permissions/object-overrides/constants/ObjectOverridePanelGridTemplateColumns';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { IconUser, IconUsers } from 'twenty-ui/icon';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

const StyledActionLabel = styled.span`
  color: ${themeCssVariables.font.color.primary};
  flex-shrink: 0;
`;

type SettingsRolePermissionsObjectOverrideRestrictedFieldsRowProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  roleIsEditable: boolean;
  restriction: FieldRestriction;
};

export const SettingsRolePermissionsObjectOverrideRestrictedFieldsRow = ({
  roleId,
  objectMetadataItem,
  roleIsEditable,
  restriction,
}: SettingsRolePermissionsObjectOverrideRestrictedFieldsRowProps) => {
  const { t } = useLingui();
  const theme = useTheme();
  const isOwnerRestriction = restriction === 'owner';
  const Icon = isOwnerRestriction ? IconUser : IconUsers;

  return (
    <TableRow gridTemplateColumns={OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS}>
      <TableCell gap={themeCssVariables.spacing[2]} overflow="hidden">
        <Icon size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        <StyledActionLabel>
          {isOwnerRestriction ? t`Only own` : t`Only owner and supporter`}
        </StyledActionLabel>
        <OverflowingTextWithTooltip
          color="tertiary"
          text={
            isOwnerRestriction
              ? `· ${t`Only the record owner can see these field values`}`
              : `· ${t`Only the record owner and its supporters can see these field values`}`
          }
        />
      </TableCell>
      <TableCell padding={`0 0 0 ${themeCssVariables.spacing[2]}`}>
        <SettingsRolePermissionsObjectOverrideSelectContainer>
          <SettingsRolePermissionsObjectRestrictedFieldsSelect
            roleId={roleId}
            objectMetadataItem={objectMetadataItem}
            restriction={restriction}
            disabled={!roleIsEditable}
          />
        </SettingsRolePermissionsObjectOverrideSelectContainer>
      </TableCell>
      <TableCell align="right" />
    </TableRow>
  );
};

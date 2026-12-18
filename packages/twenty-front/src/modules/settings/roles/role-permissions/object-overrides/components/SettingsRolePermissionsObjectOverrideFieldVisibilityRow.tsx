import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsRolePermissionsObjectFieldVisibilitySelect } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectFieldVisibilitySelect';
import { SettingsRolePermissionsObjectOverrideSelectContainer } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectOverrideSelectContainer';
import { OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS } from '@/settings/roles/role-permissions/object-overrides/constants/ObjectOverridePanelGridTemplateColumns';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { IconEye } from 'twenty-ui/icon';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

const StyledActionLabel = styled.span`
  color: ${themeCssVariables.font.color.primary};
  flex-shrink: 0;
`;

type SettingsRolePermissionsObjectOverrideFieldVisibilityRowProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
};

export const SettingsRolePermissionsObjectOverrideFieldVisibilityRow = ({
  roleId,
  objectMetadataItem,
}: SettingsRolePermissionsObjectOverrideFieldVisibilityRowProps) => {
  const { t } = useLingui();
  const theme = useTheme();

  return (
    <TableRow gridTemplateColumns={OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS}>
      <TableCell gap={themeCssVariables.spacing[2]} overflow="hidden">
        <IconEye size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        <StyledActionLabel>{t`Visibility`}</StyledActionLabel>
      </TableCell>
      <TableCell padding={`0 0 0 ${themeCssVariables.spacing[2]}`}>
        <SettingsRolePermissionsObjectOverrideSelectContainer>
          <SettingsRolePermissionsObjectFieldVisibilitySelect
            roleId={roleId}
            objectMetadataItem={objectMetadataItem}
          />
        </SettingsRolePermissionsObjectOverrideSelectContainer>
      </TableCell>
      <TableCell align="right" />
    </TableRow>
  );
};

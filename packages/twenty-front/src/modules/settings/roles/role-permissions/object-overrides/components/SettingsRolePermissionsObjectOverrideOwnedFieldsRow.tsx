import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsRolePermissionsObjectOwnedFieldsSelect } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectOwnedFieldsSelect';
import { SettingsRolePermissionsObjectOverrideSelectContainer } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectOverrideSelectContainer';
import { OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS } from '@/settings/roles/role-permissions/object-overrides/constants/ObjectOverridePanelGridTemplateColumns';
import { TableCell } from '@/ui/layout/table/components/TableCell';
import { TableRow } from '@/ui/layout/table/components/TableRow';
import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { IconUser } from 'twenty-ui/icon';
import { OverflowingTextWithTooltip } from 'twenty-ui/primitives/typography';
import { themeCssVariables, useTheme } from 'twenty-ui/theme';

const StyledActionLabel = styled.span`
  color: ${themeCssVariables.font.color.primary};
  flex-shrink: 0;
`;

type SettingsRolePermissionsObjectOverrideOwnedFieldsRowProps = {
  roleId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
  roleIsEditable: boolean;
};

export const SettingsRolePermissionsObjectOverrideOwnedFieldsRow = ({
  roleId,
  objectMetadataItem,
  roleIsEditable,
}: SettingsRolePermissionsObjectOverrideOwnedFieldsRowProps) => {
  const { t } = useLingui();
  const theme = useTheme();

  return (
    <TableRow
      gridTemplateColumns={OBJECT_OVERRIDE_PANEL_GRID_TEMPLATE_COLUMNS}
    >
      <TableCell gap={themeCssVariables.spacing[2]} overflow="hidden">
        <IconUser size={theme.icon.size.md} stroke={theme.icon.stroke.sm} />
        <StyledActionLabel>{t`Only own`}</StyledActionLabel>
        <OverflowingTextWithTooltip
          color="tertiary"
          text={`· ${t`Field values are visible only on records created by the viewer`}`}
        />
      </TableCell>
      <TableCell padding={`0 0 0 ${themeCssVariables.spacing[2]}`}>
        <SettingsRolePermissionsObjectOverrideSelectContainer>
          <SettingsRolePermissionsObjectOwnedFieldsSelect
            roleId={roleId}
            objectMetadataItem={objectMetadataItem}
            disabled={!roleIsEditable}
          />
        </SettingsRolePermissionsObjectOverrideSelectContainer>
      </TableCell>
      <TableCell align="right" />
    </TableRow>
  );
};

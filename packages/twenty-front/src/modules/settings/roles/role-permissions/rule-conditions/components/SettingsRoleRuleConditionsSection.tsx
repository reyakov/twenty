/* @license Enterprise */

import { styled } from '@linaria/react';
import { useLingui } from '@lingui/react/macro';
import { Section } from 'twenty-ui/components/layout';
import { themeCssVariables } from 'twenty-ui/theme';

import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { SettingsRoleRuleConditionFilterBuilder } from '@/settings/roles/role-permissions/rule-conditions/components/SettingsRoleRuleConditionFilterBuilder';

const StyledContent = styled.div`
  padding-bottom: ${themeCssVariables.spacing[2]};
`;

type SettingsRoleRuleConditionsSectionProps = {
  objectMetadataItem: EnrichedObjectMetadataItem;
  roleId: string;
  rowLevelPermissionRuleId: string;
};

export const SettingsRoleRuleConditionsSection = ({
  objectMetadataItem,
  roleId,
  rowLevelPermissionRuleId,
}: SettingsRoleRuleConditionsSectionProps) => {
  const { t } = useLingui();
  const objectLabelPlural = objectMetadataItem.labelPlural.toLocaleLowerCase();

  return (
    <Section.Root>
      <Section.Header
        title={t`Condition`}
        description={t`Which ${objectLabelPlural} this record-level permission applies to. Me is the person viewing.`}
      />
      <StyledContent>
        <SettingsRoleRuleConditionFilterBuilder
          roleId={roleId}
          rowLevelPermissionRuleId={rowLevelPermissionRuleId}
          objectMetadataItem={objectMetadataItem}
        />
      </StyledContent>
    </Section.Root>
  );
};

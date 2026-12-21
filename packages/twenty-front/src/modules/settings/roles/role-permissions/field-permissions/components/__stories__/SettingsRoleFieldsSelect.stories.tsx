import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { SettingsRoleFieldsSelect } from '@/settings/roles/role-permissions/field-permissions/components/SettingsRoleFieldsSelect';
import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { useState } from 'react';
import { type Meta, type StoryObj } from '@storybook/react-vite';
import { ComponentDecorator } from 'twenty-ui/testing';
import { mockedStandardObjectMetadataQueryResult } from '~/testing/mock-data/generated/metadata/objects/mock-objects-metadata';

const companyFields = (
  mockedStandardObjectMetadataQueryResult.objects?.edges?.find(
    (edge) => edge.node.nameSingular === 'company',
  )?.node.fieldsList ?? []
) as unknown as FieldMetadataItem[];

const storyFieldNames = [
  'name',
  'domainName',
  'employees',
  'annualRecurringRevenue',
  'idealCustomerProfile',
  'accountOwner',
  'createdAt',
  'createdBy',
];

const fields = companyFields.filter((field) =>
  storyFieldNames.includes(field.name),
);

const SettingsRoleFieldsSelectStory = ({
  mode,
}: {
  mode: 'read' | 'update';
}) => {
  const [allowedFieldIds, setAllowedFieldIds] = useState(() =>
    fields.map((field) => field.id),
  );
  const [fieldRestrictionByFieldId, setFieldRestrictionByFieldId] = useState<
    Record<string, FieldRestriction | null>
  >(() =>
    Object.fromEntries(
      fields.map((field) => [
        field.id,
        field.name === 'annualRecurringRevenue'
          ? 'owner'
          : field.name === 'domainName' || field.name === 'employees'
            ? 'ownerAndSupporter'
            : null,
      ]),
    ),
  );

  const restrictableFieldIds = new Set(
    fields.filter((field) => !field.isSystem).map((field) => field.id),
  );

  const restrictedFieldCount = fields.filter(
    (field) =>
      restrictableFieldIds.has(field.id) &&
      fieldRestrictionByFieldId[field.id] !== null,
  ).length;

  return (
    <SettingsRoleFieldsSelect
      dropdownId={`story-settings-role-fields-${mode}`}
      mode={mode}
      disabled={false}
      fieldMetadataItems={fields}
      allowedFieldIds={allowedFieldIds}
      lockedReasonByFieldId={{}}
      onFieldAllowedChange={({ fieldMetadataId, isAllowed }) =>
        setAllowedFieldIds((current) =>
          isAllowed
            ? [...current, fieldMetadataId]
            : current.filter((id) => id !== fieldMetadataId),
        )
      }
      fieldRestrictionByFieldId={fieldRestrictionByFieldId}
      restrictableFieldIds={restrictableFieldIds}
      onFieldRestrictionChange={({ fieldMetadataId, restriction }) =>
        setFieldRestrictionByFieldId((current) => ({
          ...current,
          [fieldMetadataId]: restriction,
        }))
      }
      restrictedFieldCount={restrictedFieldCount}
    />
  );
};

const meta: Meta<typeof SettingsRoleFieldsSelectStory> = {
  title:
    'Modules/Settings/Roles/RolePermissions/FieldPermissions/SettingsRoleFieldsSelect',
  component: SettingsRoleFieldsSelectStory,
  decorators: [ComponentDecorator],
  args: {
    mode: 'read',
  },
};

export default meta;
type Story = StoryObj<typeof SettingsRoleFieldsSelectStory>;

export const SeeFields: Story = {
  args: { mode: 'read' },
};

export const EditFields: Story = {
  args: { mode: 'update' },
};

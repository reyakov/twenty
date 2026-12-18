import { filterUserFacingFieldMetadataItems } from '@/object-metadata/utils/filterUserFacingFieldMetadataItems';
import { SettingsRolePermissionsObjectOverrideFieldVisibilityRow } from '@/settings/roles/role-permissions/object-overrides/components/SettingsRolePermissionsObjectOverrideFieldVisibilityRow';
import { settingsDraftRoleFamilyState } from '@/settings/roles/states/settingsDraftRoleFamilyState';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
import { type Meta, type StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { ComponentDecorator } from 'twenty-ui/testing';
import { mockedRoles } from '~/testing/mock-data/generated/metadata/roles/mock-roles-data';
import { getMockObjectMetadataItemOrThrow } from '~/testing/utils/getMockObjectMetadataItemOrThrow';
import { StandardObjectNameSingular } from 'twenty-shared/types';
import { type FieldPermission } from '~/generated-metadata/graphql';

const ROLE_ID = 'field-visibility-role';

const companyObjectMetadataItem = getMockObjectMetadataItemOrThrow(
  StandardObjectNameSingular.Company,
);

const offeredFields = companyObjectMetadataItem.fields
  .filter(filterUserFacingFieldMetadataItems)
  .filter(
    (field) =>
      field.id !== companyObjectMetadataItem.labelIdentifierFieldMetadataId,
  )
  .sort((fieldA, fieldB) => fieldA.label.localeCompare(fieldB.label));

const ownerFields = offeredFields.slice(0, 3);
const ownerAndSupporterFields = offeredFields.slice(3, 5);

const toFieldPermission = (
  fieldMetadataId: string,
  index: number,
): FieldPermission => ({
  __typename: 'FieldPermission',
  id: `field-visibility-permission-${index}`,
  objectMetadataId: companyObjectMetadataItem.id,
  fieldMetadataId,
  roleId: ROLE_ID,
  canReadFieldValue: null,
  canUpdateFieldValue: null,
  restrictFieldValueToOwner: index < ownerFields.length ? true : null,
  restrictFieldValueToOwnerAndSupporter:
    index < ownerFields.length ? null : true,
  rowLevelPermissionPredicateGroupId: null,
});

const meta: Meta<
  typeof SettingsRolePermissionsObjectOverrideFieldVisibilityRow
> = {
  title:
    'Modules/Settings/Roles/RolePermissions/ObjectOverrideFieldVisibilityRow',
  component: SettingsRolePermissionsObjectOverrideFieldVisibilityRow,
  decorators: [ComponentDecorator],
  args: {
    roleId: ROLE_ID,
    objectMetadataItem: companyObjectMetadataItem,
  },
  beforeEach: () => {
    const roleAtom = settingsDraftRoleFamilyState.atomFamily(ROLE_ID);

    jotaiStore.set(roleAtom, {
      ...jotaiStore.get(roleAtom),
      ...mockedRoles[0],
      id: ROLE_ID,
      fieldPermissions: [...ownerFields, ...ownerAndSupporterFields].map(
        ({ id }, index) => toFieldPermission(id, index),
      ),
    });
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    expect(canvas.getByText('Visibility')).toBeVisible();
    const ownerTriggerLabel = `Owner · ${ownerFields.length} of ${offeredFields.length} fields`;

    expect(canvas.getByText(ownerTriggerLabel)).toBeVisible();

    await userEvent.click(canvas.getByText(ownerTriggerLabel));

    const ownerFieldsList = await within(document.body).findByRole('listbox', {
      name: 'Fields only the owner can see',
    });

    expect(
      within(ownerFieldsList).getByRole('option', {
        name: new RegExp(ownerFields[0].label),
      }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(ownerFieldsList).queryByRole('option', {
        name: new RegExp(ownerAndSupporterFields[0].label),
      }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      within(document.body).getByRole('radio', { name: 'Owner and supporter' }),
    );

    const ownerAndSupporterFieldsList = await within(document.body).findByRole(
      'listbox',
      {
        name: 'Fields only the owner and supporters can see',
      },
    );

    expect(
      within(ownerAndSupporterFieldsList).getByRole('option', {
        name: new RegExp(ownerAndSupporterFields[0].label),
      }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(document.body).getByText(
        `Owner and supporter · ${ownerAndSupporterFields.length} of ${offeredFields.length} fields`,
      ),
    ).toBeVisible();
    expect(
      within(ownerAndSupporterFieldsList).queryByRole('option', {
        name: new RegExp(ownerFields[0].label),
      }),
    ).not.toBeInTheDocument();
  },
};

import {
  getFieldPermissionWithAllowedChange,
  getFieldPermissionWithCreatorRestriction,
} from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { type FieldPermission } from '~/generated-metadata/graphql';

const buildFieldPermission = (
  overrides: Partial<FieldPermission> = {},
): FieldPermission => ({
  id: 'field-permission-id',
  roleId: 'role-id',
  objectMetadataId: 'object-metadata-id',
  fieldMetadataId: 'field-metadata-id',
  canReadFieldValue: null,
  canUpdateFieldValue: null,
  restrictFieldValueToCreator: null,
  ...overrides,
});

describe('getFieldPermissionWithAllowedChange', () => {
  it('should restrict the field to its creator when selected', () => {
    expect(
      getFieldPermissionWithCreatorRestriction({
        fieldPermission: buildFieldPermission(),
        isOwned: true,
      }).restrictFieldValueToCreator,
    ).toBe(true);
  });

  it('should clear the creator restriction when unselected', () => {
    expect(
      getFieldPermissionWithCreatorRestriction({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToCreator: true,
        }),
        isOwned: false,
      }).restrictFieldValueToCreator,
    ).toBeNull();
  });

  it('should clear the creator restriction when the field stops being readable', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToCreator: true,
        }),
        mode: 'read',
        isAllowed: false,
      }).restrictFieldValueToCreator,
    ).toBeNull();
  });

  it('should keep the creator restriction when the field becomes readable again', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          canReadFieldValue: false,
          restrictFieldValueToCreator: true,
        }),
        mode: 'read',
        isAllowed: true,
      }).restrictFieldValueToCreator,
    ).toBe(true);
  });

  it('should keep the creator restriction when the field stops being editable', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToCreator: true,
        }),
        mode: 'update',
        isAllowed: false,
      }),
    ).toMatchObject({
      canUpdateFieldValue: false,
      restrictFieldValueToCreator: true,
    });
  });
});

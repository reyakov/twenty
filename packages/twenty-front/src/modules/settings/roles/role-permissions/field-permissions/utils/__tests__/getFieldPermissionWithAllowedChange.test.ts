import {
  getFieldPermissionWithAllowedChange,
  getFieldPermissionWithRestriction,
  getFieldPermissionWithRestrictionChoice,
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
  restrictFieldValueToOwner: null,
  ...overrides,
});

describe('getFieldPermissionWithRestriction', () => {
  it('should restrict the field to its owner when selected', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission(),
        restriction: 'owner',
        isRestricted: true,
      }),
    ).toMatchObject({
      restrictFieldValueToOwner: true,
    });
  });

  it('should clear the owner restriction when unselected', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        restriction: 'owner',
        isRestricted: false,
      }).restrictFieldValueToOwner,
    ).toBeNull();
  });
});

describe('getFieldPermissionWithRestrictionChoice', () => {
  it('should release the restriction when choosing everyone', () => {
    expect(
      getFieldPermissionWithRestrictionChoice({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        restriction: null,
      }).restrictFieldValueToOwner,
    ).toBeNull();
  });

  it('should restrict to the owner when choosing the owner option', () => {
    expect(
      getFieldPermissionWithRestrictionChoice({
        fieldPermission: buildFieldPermission(),
        restriction: 'owner',
      }).restrictFieldValueToOwner,
    ).toBe(true);
  });
});

describe('getFieldPermissionWithAllowedChange', () => {
  it('should release the restriction when read access is removed', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        mode: 'read',
        isAllowed: false,
      }),
    ).toMatchObject({
      canReadFieldValue: false,
      canUpdateFieldValue: false,
      restrictFieldValueToOwner: null,
    });
  });

  it('should keep the restriction when the field becomes readable again', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          canReadFieldValue: false,
          restrictFieldValueToOwner: true,
        }),
        mode: 'read',
        isAllowed: true,
      }).restrictFieldValueToOwner,
    ).toBe(true);
  });

  it('should keep the restriction when the field stops being editable', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        mode: 'update',
        isAllowed: false,
      }),
    ).toMatchObject({
      canUpdateFieldValue: false,
      restrictFieldValueToOwner: true,
    });
  });
});

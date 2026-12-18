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
  restrictFieldValueToOwnerAndSupporter: null,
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
      restrictFieldValueToOwnerAndSupporter: null,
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

  it('should restrict the field to its owner and supporters when selected', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission(),
        restriction: 'ownerAndSupporter',
        isRestricted: true,
      }).restrictFieldValueToOwnerAndSupporter,
    ).toBe(true);
  });

  it('should clear the owner and supporter restriction when unselected', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwnerAndSupporter: true,
        }),
        restriction: 'ownerAndSupporter',
        isRestricted: false,
      }),
    ).toMatchObject({
      restrictFieldValueToOwner: null,
      restrictFieldValueToOwnerAndSupporter: null,
    });
  });

  it('should release the other option when the field changes option', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        restriction: 'ownerAndSupporter',
        isRestricted: true,
      }),
    ).toMatchObject({
      restrictFieldValueToOwner: null,
      restrictFieldValueToOwnerAndSupporter: true,
    });
  });

  it('should not bring back the other option when the field is only released', () => {
    expect(
      getFieldPermissionWithRestriction({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwnerAndSupporter: null,
        }),
        restriction: 'ownerAndSupporter',
        isRestricted: false,
      }).restrictFieldValueToOwner,
    ).toBeNull();
  });
});

describe('getFieldPermissionWithRestrictionChoice', () => {
  it('should restrict to the owner and release the supporter option', () => {
    expect(
      getFieldPermissionWithRestrictionChoice({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwnerAndSupporter: true,
        }),
        restriction: 'owner',
      }),
    ).toMatchObject({
      restrictFieldValueToOwner: true,
      restrictFieldValueToOwnerAndSupporter: null,
    });
  });

  it('should release both options when set to everyone', () => {
    expect(
      getFieldPermissionWithRestrictionChoice({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        restriction: null,
      }),
    ).toMatchObject({
      restrictFieldValueToOwner: null,
      restrictFieldValueToOwnerAndSupporter: null,
    });
  });
});

describe('getFieldPermissionWithAllowedChange', () => {
  it('should clear both restrictions when the field stops being readable', () => {
    expect(
      getFieldPermissionWithAllowedChange({
        fieldPermission: buildFieldPermission({
          restrictFieldValueToOwnerAndSupporter: true,
        }),
        mode: 'read',
        isAllowed: false,
      }),
    ).toMatchObject({
      canReadFieldValue: false,
      canUpdateFieldValue: false,
      restrictFieldValueToOwner: null,
      restrictFieldValueToOwnerAndSupporter: null,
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

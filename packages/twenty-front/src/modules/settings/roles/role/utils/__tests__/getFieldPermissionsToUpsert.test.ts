import { getFieldPermissionsToUpsert } from '@/settings/roles/role/utils/getFieldPermissionsToUpsert';
import { type FieldPermission } from '~/generated-metadata/graphql';

const buildFieldPermission = (
  overrides: Partial<FieldPermission> = {},
): FieldPermission => ({
  __typename: 'FieldPermission',
  id: 'field-permission-id',
  roleId: 'role-id',
  objectMetadataId: 'object-id',
  fieldMetadataId: 'field-id',
  canReadFieldValue: false,
  canUpdateFieldValue: null,
  restrictFieldValueToOwner: null,
  restrictFieldValueToOwnerAndSupporter: null,
  rowLevelPermissionPredicateGroupId: null,
  ...overrides,
});

describe('getFieldPermissionsToUpsert', () => {
  it('compares a field only with the entry of the same record-level permission', () => {
    const persistedFieldPermissions = [
      buildFieldPermission({ rowLevelPermissionPredicateGroupId: 'group-1' }),
      buildFieldPermission({
        rowLevelPermissionPredicateGroupId: 'group-2',
        canReadFieldValue: null,
      }),
    ];

    const fieldPermissionsToUpsert = getFieldPermissionsToUpsert({
      dirtyFieldPermissions: [
        buildFieldPermission({ rowLevelPermissionPredicateGroupId: 'group-1' }),
        buildFieldPermission({ rowLevelPermissionPredicateGroupId: 'group-2' }),
      ],
      persistedFieldPermissions,
    });

    expect(
      fieldPermissionsToUpsert.map(
        ({ rowLevelPermissionPredicateGroupId }) =>
          rowLevelPermissionPredicateGroupId,
      ),
    ).toEqual(['group-2']);
  });

  it('upserts a new entry only when it restricts the field', () => {
    const fieldPermissionsToUpsert = getFieldPermissionsToUpsert({
      dirtyFieldPermissions: [
        buildFieldPermission({ rowLevelPermissionPredicateGroupId: 'group-1' }),
        buildFieldPermission({
          rowLevelPermissionPredicateGroupId: 'group-2',
          canReadFieldValue: null,
        }),
      ],
      persistedFieldPermissions: [],
    });

    expect(
      fieldPermissionsToUpsert.map(
        ({ rowLevelPermissionPredicateGroupId }) =>
          rowLevelPermissionPredicateGroupId,
      ),
    ).toEqual(['group-1']);
  });

  it('should send a field whose owner restriction was just added', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: true }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: null }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('should send a field whose owner restriction was just cleared', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: null }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: true }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('should not send a field whose owner restriction did not change', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: true }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwner: true }),
        ],
      }),
    ).toHaveLength(0);
  });

  it('should send a field whose restriction just moved to the owner and supporters', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({
            restrictFieldValueToOwner: null,
            restrictFieldValueToOwnerAndSupporter: true,
          }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({
            restrictFieldValueToOwner: true,
            restrictFieldValueToOwnerAndSupporter: null,
          }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('should send a new field permission that restricts a field to supporters', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToOwnerAndSupporter: true }),
        ],
        persistedFieldPermissions: [],
      }),
    ).toHaveLength(1);
  });

  it('should not send a new field permission that restricts nothing', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ canReadFieldValue: null }),
        ],
        persistedFieldPermissions: [],
      }),
    ).toHaveLength(0);
  });
});

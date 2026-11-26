import { getFieldPermissionsToUpsert } from '@/settings/roles/role/utils/getFieldPermissionsToUpsert';
import { type FieldPermission } from '~/generated-metadata/graphql';

const OBJECT_METADATA_ID = 'object-metadata-id';
const FIELD_METADATA_ID = 'field-metadata-id';

const buildFieldPermission = (
  overrides: Partial<FieldPermission> = {},
): FieldPermission => ({
  id: 'field-permission-id',
  roleId: 'role-id',
  objectMetadataId: OBJECT_METADATA_ID,
  fieldMetadataId: FIELD_METADATA_ID,
  canReadFieldValue: null,
  canUpdateFieldValue: null,
  restrictFieldValueToCreator: null,
  ...overrides,
});

describe('getFieldPermissionsToUpsert', () => {
  it('should send a field whose creator restriction was just added', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: true }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: null }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('should send a field whose creator restriction was just cleared', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: null }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: true }),
        ],
      }),
    ).toHaveLength(1);
  });

  it('should not send a field whose creator restriction did not change', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: true }),
        ],
        persistedFieldPermissions: [
          buildFieldPermission({ restrictFieldValueToCreator: true }),
        ],
      }),
    ).toHaveLength(0);
  });

  it('should not send a new field permission that restricts nothing', () => {
    expect(
      getFieldPermissionsToUpsert({
        dirtyFieldPermissions: [buildFieldPermission()],
        persistedFieldPermissions: [],
      }),
    ).toHaveLength(0);
  });
});

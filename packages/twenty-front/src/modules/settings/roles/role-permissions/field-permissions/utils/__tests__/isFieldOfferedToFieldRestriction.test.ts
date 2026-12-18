import { isFieldAvailableForFieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';
import { type FieldPermission } from '~/generated-metadata/graphql';

const FIELD_METADATA_ID = 'field-metadata-id';
const LABEL_IDENTIFIER_FIELD_METADATA_ID = 'label-identifier-field-metadata-id';

const getFieldPermission = (
  overrides: Partial<FieldPermission>,
): FieldPermission => ({
  __typename: 'FieldPermission',
  id: 'field-permission-id',
  objectMetadataId: 'object-metadata-id',
  fieldMetadataId: FIELD_METADATA_ID,
  roleId: 'role-id',
  canReadFieldValue: null,
  canUpdateFieldValue: null,
  restrictFieldValueToOwner: null,
  restrictFieldValueToOwnerAndSupporter: null,
  rowLevelPermissionPredicateGroupId: null,
  ...overrides,
});

describe('isFieldAvailableForFieldRestriction', () => {
  it('offers a readable field', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        isSystem: false,
        fieldPermission: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(true);
  });

  it('does not offer a field the role cannot read', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        isSystem: false,
        fieldPermission: getFieldPermission({ canReadFieldValue: false }),
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });

  it('does not offer the label identifier', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
        isSystem: false,
        fieldPermission: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });

  it('does not offer a system field', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        isSystem: true,
        fieldPermission: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });
});

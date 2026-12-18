import {
  isFieldAvailableForFieldRestriction,
  isFieldHeldByOtherFieldRestriction,
} from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';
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
        fieldPermission: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(true);
  });

  it('does not offer a field the role cannot read', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        fieldPermission: getFieldPermission({ canReadFieldValue: false }),
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });

  it('does not offer the label identifier', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
        fieldPermission: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });
});

describe('isFieldHeldByOtherFieldRestriction', () => {
  it('is false for a field neither option holds', () => {
    expect(
      isFieldHeldByOtherFieldRestriction({
        fieldPermission: undefined,
        restriction: 'owner',
      }),
    ).toBe(false);
  });

  it('is false for a field the option itself holds', () => {
    expect(
      isFieldHeldByOtherFieldRestriction({
        fieldPermission: getFieldPermission({
          restrictFieldValueToOwner: true,
        }),
        restriction: 'owner',
      }),
    ).toBe(false);
  });

  it.each([
    ['owner', { restrictFieldValueToOwnerAndSupporter: true }],
    ['ownerAndSupporter', { restrictFieldValueToOwner: true }],
  ] as const)(
    'is true under %s for a field the other option holds',
    (restriction, overrides) => {
      expect(
        isFieldHeldByOtherFieldRestriction({
          fieldPermission: getFieldPermission(overrides),
          restriction,
        }),
      ).toBe(true);
    },
  );
});

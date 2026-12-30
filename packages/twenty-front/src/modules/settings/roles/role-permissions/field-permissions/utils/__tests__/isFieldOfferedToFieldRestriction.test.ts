import { isFieldAvailableForFieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/isFieldOfferedToFieldRestriction';

const FIELD_METADATA_ID = 'field-metadata-id';
const FIELD_UNIVERSAL_IDENTIFIER = 'field-universal-identifier';
const LABEL_IDENTIFIER_FIELD_METADATA_ID = 'label-identifier-field-metadata-id';

describe('isFieldAvailableForFieldRestriction', () => {
  it('offers a readable field', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        fieldUniversalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
        isSystem: false,
        fieldRestrictions: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(true);
  });

  it('does not offer a field the role cannot read', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        fieldUniversalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
        isSystem: false,
        fieldRestrictions: {
          unreadableFields: [FIELD_UNIVERSAL_IDENTIFIER],
        },
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });

  it('does not offer the label identifier', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
        fieldUniversalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
        isSystem: false,
        fieldRestrictions: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });

  it('does not offer a system field', () => {
    expect(
      isFieldAvailableForFieldRestriction({
        fieldMetadataId: FIELD_METADATA_ID,
        fieldUniversalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
        isSystem: true,
        fieldRestrictions: undefined,
        labelIdentifierFieldMetadataId: LABEL_IDENTIFIER_FIELD_METADATA_ID,
      }),
    ).toBe(false);
  });
});

import { getFieldPermissions } from '@/object-metadata/utils/getFieldPermissions';

const FIELD_METADATA_ID = 'field-metadata-id';

describe('getFieldPermissions', () => {
  it('should allow reading and updating a field without restriction', () => {
    expect(
      getFieldPermissions({
        objectPermissions: {
          unreadableFields: [],
          uneditableFields: [],
          creatorRestrictedFields: [],
        },
        fieldMetadataId: FIELD_METADATA_ID,
      }),
    ).toEqual({
      canReadField: true,
      canUpdateField: true,
      restrictToCreator: false,
    });
  });

  it('should only deny what the restriction explicitly denies', () => {
    expect(
      getFieldPermissions({
        objectPermissions: {
          unreadableFields: [],
          uneditableFields: [FIELD_METADATA_ID],
          creatorRestrictedFields: [],
        },
        fieldMetadataId: FIELD_METADATA_ID,
      }),
    ).toEqual({
      canReadField: true,
      canUpdateField: false,
      restrictToCreator: false,
    });
  });

  it('should deny reading a field restricted for reading', () => {
    expect(
      getFieldPermissions({
        objectPermissions: {
          unreadableFields: [FIELD_METADATA_ID],
          uneditableFields: [FIELD_METADATA_ID],
          creatorRestrictedFields: [],
        },
        fieldMetadataId: FIELD_METADATA_ID,
      }),
    ).toEqual({
      canReadField: false,
      canUpdateField: false,
      restrictToCreator: false,
    });
  });

  it('should flag a field restricted to the record creator', () => {
    expect(
      getFieldPermissions({
        objectPermissions: {
          unreadableFields: [],
          uneditableFields: [],
          creatorRestrictedFields: [FIELD_METADATA_ID],
        },
        fieldMetadataId: FIELD_METADATA_ID,
      }),
    ).toEqual({
      canReadField: true,
      canUpdateField: true,
      restrictToCreator: true,
    });
  });
});

import {
  getRecordSupportersPlacement,
  type RecordSupportersPlacement,
} from '@/page-layout/widgets/fields/utils/getRecordSupportersPlacement';

const OWNER_FIELD_METADATA_ID = 'owner-field';
const NAME_FIELD_METADATA_ID = 'name-field';
const DOMAIN_FIELD_METADATA_ID = 'domain-field';

const toGroup = (
  groupId: string,
  fieldMetadataIds: string[],
  fieldMetadataNames: Record<string, string> = {},
) => ({
  id: groupId,
  fields: fieldMetadataIds.map((fieldMetadataId) => ({
    fieldMetadataItem: {
      id: fieldMetadataId,
      name: fieldMetadataNames[fieldMetadataId] ?? fieldMetadataId,
    },
  })),
});

describe('getRecordSupportersPlacement', () => {
  it('puts the row right after the owner row of the block that shows it', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [
          toGroup('business', [DOMAIN_FIELD_METADATA_ID]),
          toGroup('general', [NAME_FIELD_METADATA_ID, OWNER_FIELD_METADATA_ID]),
        ],
        ownerFieldMetadataId: OWNER_FIELD_METADATA_ID,
      }),
    ).toEqual<RecordSupportersPlacement | undefined>({
      afterFieldMetadataId: OWNER_FIELD_METADATA_ID,
      groupId: 'general',
    });
  });

  it('leads the first block when the owner row is not on display', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [toGroup('general', [NAME_FIELD_METADATA_ID])],
        ownerFieldMetadataId: OWNER_FIELD_METADATA_ID,
      }),
    ).toEqual<RecordSupportersPlacement | undefined>({ groupId: 'general' });
  });

  it('leads the first block when the object has no owner field', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [toGroup('general', [NAME_FIELD_METADATA_ID])],
        ownerFieldMetadataId: undefined,
      }),
    ).toEqual<RecordSupportersPlacement | undefined>({ groupId: 'general' });
  });

  it('skips blocks without fields', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [
          toGroup('empty', []),
          toGroup('general', [NAME_FIELD_METADATA_ID]),
        ],
        ownerFieldMetadataId: undefined,
      }),
    ).toEqual<RecordSupportersPlacement | undefined>({ groupId: 'general' });
  });

  it('places nothing when the real supporters field is already displayed', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [
          toGroup('general', [NAME_FIELD_METADATA_ID, 'supporters-field'], {
            'supporters-field': 'supporters',
          }),
        ],
        ownerFieldMetadataId: undefined,
      }),
    ).toBeUndefined();
  });

  it('places nothing when no block shows a field', () => {
    expect(
      getRecordSupportersPlacement({
        groups: [toGroup('empty', [])],
        ownerFieldMetadataId: OWNER_FIELD_METADATA_ID,
      }),
    ).toBeUndefined();
  });
});

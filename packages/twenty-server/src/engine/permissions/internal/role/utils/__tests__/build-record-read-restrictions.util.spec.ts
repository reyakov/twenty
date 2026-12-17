import { type ObjectRecordsPermissions } from 'twenty-shared/types';

import { buildRecordReadRestrictions } from 'src/engine/permissions/internal/role/utils/build-record-read-restrictions.util';

const buildObjectRecordsPermissions = (
  overrides: Partial<ObjectRecordsPermissions>,
): ObjectRecordsPermissions => ({
  canCreateAllRecords: true,
  canReadAllRecords: true,
  canUpdateAllRecords: true,
  canSoftDeleteAllRecords: true,
  canDestroyAllRecords: true,
  unreadableFields: [],
  uneditableFields: [],
  ownerRestrictedFields: [],
  ownerAndSupporterRestrictedFields: [],
  ...overrides,
});

describe('buildRecordReadRestrictions', () => {
  it('should restrict nothing when no object has permissions', () => {
    expect(
      buildRecordReadRestrictions({ recordsPermissions: { objects: {} } }),
    ).toEqual({
      unreadableObjectMetadataIds: new Set(),
      unreadableFieldMetadataIds: new Set(),
      ownerRestrictedFieldMetadataIds: new Set(),
      ownerAndSupporterRestrictedFieldMetadataIds: new Set(),
    });
  });

  it('should list objects the role cannot read', () => {
    const { unreadableObjectMetadataIds } = buildRecordReadRestrictions({
      recordsPermissions: {
        objects: {
          readable: buildObjectRecordsPermissions({}),
          unreadable: buildObjectRecordsPermissions({
            canReadAllRecords: false,
          }),
        },
      },
    });

    expect(unreadableObjectMetadataIds).toEqual(new Set(['unreadable']));
  });

  it('should list only the fields denied for reading, across objects', () => {
    const { unreadableFieldMetadataIds } = buildRecordReadRestrictions({
      recordsPermissions: {
        objects: {
          person: buildObjectRecordsPermissions({
            unreadableFields: ['jobTitle'],
            uneditableFields: ['jobTitle', 'city'],
          }),
          company: buildObjectRecordsPermissions({
            unreadableFields: ['name'],
            uneditableFields: ['name'],
          }),
        },
      },
    });

    expect(unreadableFieldMetadataIds).toEqual(new Set(['jobTitle', 'name']));
  });

  it('should not throw on a cache entry written before the upgrade', () => {
    const cachedEntry = JSON.parse(
      JSON.stringify({
        canCreateAllRecords: true,
        canReadAllRecords: true,
        canUpdateAllRecords: true,
        canSoftDeleteAllRecords: true,
        canDestroyAllRecords: true,
        restrictedFields: {},
      }),
    );

    expect(
      buildRecordReadRestrictions({
        recordsPermissions: { objects: { 'object-id': cachedEntry } },
      }).unreadableFieldMetadataIds.size,
    ).toBe(0);
  });

  it('should merge the creator restricted fields of every cached object', () => {
    const { ownerRestrictedFieldMetadataIds } = buildRecordReadRestrictions({
      recordsPermissions: {
        objects: {
          person: buildObjectRecordsPermissions({
            ownerRestrictedFields: ['annualRevenue'],
            ownerAndSupporterRestrictedFields: [],
          }),
          company: buildObjectRecordsPermissions({
            ownerRestrictedFields: ['industry', 'annualRevenue'],
            ownerAndSupporterRestrictedFields: [],
          }),
        },
      },
    });

    expect(ownerRestrictedFieldMetadataIds).toEqual(
      new Set(['annualRevenue', 'industry']),
    );
  });

  it('should default the creator restricted fields of a legacy cache entry to empty', () => {
    const legacyEntry = {
      canCreateAllRecords: true,
      canReadAllRecords: true,
      canUpdateAllRecords: true,
      canSoftDeleteAllRecords: true,
      canDestroyAllRecords: true,
      unreadableFields: ['secret'],
      uneditableFields: [],
    } as unknown as ObjectRecordsPermissions;

    const { ownerRestrictedFieldMetadataIds } = buildRecordReadRestrictions({
      recordsPermissions: { objects: { 'object-id': legacyEntry } },
    });

    expect(ownerRestrictedFieldMetadataIds.size).toBe(0);
  });
});

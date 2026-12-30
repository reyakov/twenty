import { type ObjectRecordsPermissions } from 'twenty-shared/types';

import { NO_ROLE_RECORDS_PERMISSIONS } from 'src/engine/permissions/internal/constants/no-role-records-permissions.constant';
import { computePermissionIntersection } from 'src/engine/permissions/internal/role/utils/compute-permission-intersection.util';
import { computePermissionUnion } from 'src/engine/permissions/internal/role/utils/compute-permission-union.util';
import { mergeRestrictedFieldsAcrossRoles } from 'src/engine/permissions/internal/role/utils/merge-restricted-fields-across-roles.util';
import { type RoleRecordsPermissions } from 'src/engine/permissions/types/role-records-permissions.type';

const OBJECT_ID = 'object-1';

const buildObjectRecordsPermissions = (
  overrides: Partial<ObjectRecordsPermissions>,
): ObjectRecordsPermissions => ({
  canCreateAllRecords: false,
  canReadAllRecords: false,
  canUpdateAllRecords: false,
  canSoftDeleteAllRecords: false,
  canDestroyAllRecords: false,
  unreadableFields: [],
  uneditableFields: [],
  ownerRestrictedFields: [],
  ...overrides,
});

const buildRole = (
  objects: RoleRecordsPermissions['objects'],
): RoleRecordsPermissions => ({ ...NO_ROLE_RECORDS_PERMISSIONS, objects });

describe('mergeRestrictedFieldsAcrossRoles', () => {
  it('should union the owner restricted fields of every role', () => {
    expect(
      mergeRestrictedFieldsAcrossRoles({
        objectRecordsPermissionsPerRole: [
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['industry'],
          }),
          undefined,
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['industry', 'name'],
          }),
        ],
      }),
    ).toEqual({
      ownerRestrictedFields: ['industry', 'name'],
    });
  });
});

describe('restricted fields across roles', () => {
  it('should union owner restricted fields in the union of two roles', () => {
    const result = computePermissionUnion([
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['annualRevenue'],
        }),
      }),
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['industry'],
        }),
      }),
    ]);

    expect(result.objects[OBJECT_ID]?.ownerRestrictedFields).toEqual([
      'annualRevenue',
      'industry',
    ]);
  });

  it('should union owner restricted fields in the intersection of two roles', () => {
    const result = computePermissionIntersection([
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['annualRevenue'],
        }),
      }),
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['industry'],
        }),
      }),
    ]);

    expect(result.objects[OBJECT_ID]?.ownerRestrictedFields).toEqual([
      'annualRevenue',
      'industry',
    ]);
  });
});

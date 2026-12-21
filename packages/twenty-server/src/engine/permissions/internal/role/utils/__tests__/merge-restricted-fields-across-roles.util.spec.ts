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
  ownerAndSupporterRestrictedFields: [],
  ...overrides,
});

const buildRole = (
  objects: RoleRecordsPermissions['objects'],
): RoleRecordsPermissions => ({ ...NO_ROLE_RECORDS_PERMISSIONS, objects });

describe('mergeRestrictedFieldsAcrossRoles', () => {
  it('should gather the restricted fields of every role', () => {
    expect(
      mergeRestrictedFieldsAcrossRoles({
        objectRecordsPermissionsPerRole: [
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['industry'],
            ownerAndSupporterRestrictedFields: ['annualRevenue'],
          }),
          undefined,
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['industry', 'name'],
            ownerAndSupporterRestrictedFields: ['people'],
          }),
        ],
        isStrictestKept: false,
      }),
    ).toEqual({
      ownerRestrictedFields: ['industry', 'name'],
      ownerAndSupporterRestrictedFields: ['annualRevenue', 'people'],
    });
  });

  it('should keep the widest option when roles add up', () => {
    expect(
      mergeRestrictedFieldsAcrossRoles({
        objectRecordsPermissionsPerRole: [
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['annualRevenue'],
          }),
          buildObjectRecordsPermissions({
            ownerAndSupporterRestrictedFields: ['annualRevenue'],
          }),
        ],
        isStrictestKept: false,
      }),
    ).toEqual({
      ownerRestrictedFields: [],
      ownerAndSupporterRestrictedFields: ['annualRevenue'],
    });
  });

  it('should keep the narrowest option when every role must allow', () => {
    expect(
      mergeRestrictedFieldsAcrossRoles({
        objectRecordsPermissionsPerRole: [
          buildObjectRecordsPermissions({
            ownerRestrictedFields: ['annualRevenue'],
          }),
          buildObjectRecordsPermissions({
            ownerAndSupporterRestrictedFields: ['annualRevenue'],
          }),
        ],
        isStrictestKept: true,
      }),
    ).toEqual({
      ownerRestrictedFields: ['annualRevenue'],
      ownerAndSupporterRestrictedFields: [],
    });
  });
});

describe('restricted fields across roles', () => {
  it('should let the widest option win in the union of two roles', () => {
    const result = computePermissionUnion([
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['annualRevenue'],
        }),
      }),
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerAndSupporterRestrictedFields: ['annualRevenue', 'industry'],
        }),
      }),
    ]);

    expect(result.objects[OBJECT_ID]?.ownerRestrictedFields).toEqual([]);
    expect(
      result.objects[OBJECT_ID]?.ownerAndSupporterRestrictedFields,
    ).toEqual(['annualRevenue', 'industry']);
  });

  it('should let the narrowest option win in the intersection of two roles', () => {
    const result = computePermissionIntersection([
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerRestrictedFields: ['annualRevenue'],
        }),
      }),
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerAndSupporterRestrictedFields: ['annualRevenue', 'industry'],
        }),
      }),
    ]);

    expect(result.objects[OBJECT_ID]?.ownerRestrictedFields).toEqual([
      'annualRevenue',
    ]);
    expect(
      result.objects[OBJECT_ID]?.ownerAndSupporterRestrictedFields,
    ).toEqual(['industry']);
  });

  it('should union the owner and supporter restricted fields of every role', () => {
    const result = computePermissionUnion([
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerAndSupporterRestrictedFields: ['annualRevenue'],
        }),
      }),
      buildRole({
        [OBJECT_ID]: buildObjectRecordsPermissions({
          ownerAndSupporterRestrictedFields: ['industry'],
        }),
      }),
    ]);

    expect(
      result.objects[OBJECT_ID]?.ownerAndSupporterRestrictedFields,
    ).toEqual(['annualRevenue', 'industry']);
  });
});

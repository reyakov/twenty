import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { PermissionFlagType } from 'twenty-shared/constants';

import { computeRoleRecordsPermissions } from 'src/engine/permissions/role/utils/compute-role-records-permissions.util';

const RECORD_OWNER_OBJECT_METADATA_ID = 'record-owner-object-metadata-id';
const COMPANY_OBJECT_METADATA_ID = 'company-object-metadata-id';

type RoleDefinition = Parameters<
  typeof computeRoleRecordsPermissions
>[0]['roleDefinition'];

const buildRoleDefinition = (
  overrides: Partial<RoleDefinition> = {},
): RoleDefinition => ({
  canCreateAllObjectRecords: false,
  canReadAllObjectRecords: false,
  canUpdateAllObjectRecords: false,
  canSoftDeleteAllObjectRecords: false,
  canDestroyAllObjectRecords: false,
  isPermissionFlagGranted: () => false,
  isPrincipalBaseAccessRole: false,
  objectPermissions: [],
  fieldPermissions: [],
  rowLevelPermissionRules: [],
  rowLevelPermissionPredicates: [],
  rowLevelPermissionPredicateGroups: [],
  ...overrides,
});

const computePermissions = ({
  roleDefinition = buildRoleDefinition(),
}: {
  roleDefinition?: RoleDefinition;
} = {}) =>
  computeRoleRecordsPermissions({
    roleDefinition,
    objectMetadataCollection: [
      {
        id: RECORD_OWNER_OBJECT_METADATA_ID,
        isSystem: true,
        universalIdentifier: STANDARD_OBJECTS.recordOwner.universalIdentifier,
        labelIdentifierFieldMetadataId: null,
      },
      {
        id: COMPANY_OBJECT_METADATA_ID,
        isSystem: false,
        universalIdentifier: STANDARD_OBJECTS.company.universalIdentifier,
        labelIdentifierFieldMetadataId: 'company-name-field-id',
      },
    ],
    resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
      fieldMetadataId,
    ],
  }).objects;

describe('recordOwner object role permissions', () => {
  it('gives a deny-all role read access without any write access', () => {
    const permissions = computePermissions();

    expect(permissions[RECORD_OWNER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });

  it('lets a role with the DATA_MODEL permission flag write owner rows but never destroy them', () => {
    const permissions = computePermissions({
      roleDefinition: buildRoleDefinition({
        isPermissionFlagGranted: (permissionFlag) =>
          permissionFlag === PermissionFlagType.DATA_MODEL,
      }),
    });

    expect(permissions[RECORD_OWNER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: true,
      canUpdateAllRecords: true,
      canSoftDeleteAllRecords: true,
      canDestroyAllRecords: false,
    });
  });

  it('lets a role that can update all object records write owner rows without destroy access', () => {
    const permissions = computePermissions({
      roleDefinition: buildRoleDefinition({
        canUpdateAllObjectRecords: true,
      }),
    });

    expect(permissions[RECORD_OWNER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: true,
      canUpdateAllRecords: true,
      canSoftDeleteAllRecords: true,
      canDestroyAllRecords: false,
    });
  });

  it('does not widen the permissions of other business objects', () => {
    const permissions = computePermissions({
      roleDefinition: buildRoleDefinition({
        canReadAllObjectRecords: true,
      }),
    });

    expect(permissions[COMPANY_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });
});

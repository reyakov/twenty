import { STANDARD_OBJECTS } from 'twenty-shared/metadata';

import { computeRoleRecordsPermissions } from 'src/engine/permissions/role/utils/compute-role-records-permissions.util';

const SUPPORTER_OBJECT_METADATA_ID = 'supporter-object-metadata-id';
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
        id: SUPPORTER_OBJECT_METADATA_ID,
        isSystem: true,
        universalIdentifier: STANDARD_OBJECTS.supporter.universalIdentifier,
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

describe('supporter object role permissions', () => {
  it('gives a deny-all role read access to supporters without any write access', () => {
    const permissions = computePermissions();

    expect(permissions[SUPPORTER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });

  it('keeps supporter writes disabled even when the role grants all object records', () => {
    const permissions = computePermissions({
      roleDefinition: buildRoleDefinition({
        canCreateAllObjectRecords: true,
        canReadAllObjectRecords: true,
        canUpdateAllObjectRecords: true,
        canSoftDeleteAllObjectRecords: true,
        canDestroyAllObjectRecords: true,
      }),
    });

    expect(permissions[SUPPORTER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
      canDestroyAllRecords: false,
    });
  });

  it('keeps supporter writes disabled despite an explicit object permission granting them', () => {
    const permissions = computePermissions({
      roleDefinition: buildRoleDefinition({
        objectPermissions: [
          {
            objectMetadataId: SUPPORTER_OBJECT_METADATA_ID,
            canCreateObjectRecords: true,
            canReadObjectRecords: false,
            canUpdateObjectRecords: true,
            canSoftDeleteObjectRecords: true,
            canDestroyObjectRecords: true,
          },
        ],
      }),
    });

    expect(permissions[SUPPORTER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
      canUpdateAllRecords: false,
      canSoftDeleteAllRecords: false,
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
    expect(permissions[SUPPORTER_OBJECT_METADATA_ID]).toMatchObject({
      canReadAllRecords: true,
      canCreateAllRecords: false,
    });
  });
});

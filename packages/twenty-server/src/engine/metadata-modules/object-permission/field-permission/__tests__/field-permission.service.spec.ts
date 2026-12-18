import { Test } from '@nestjs/testing';

import { ApplicationService } from 'src/engine/core-modules/application/application.service';
import { WorkspaceManyOrAllFlatEntityMapsCacheService } from 'src/engine/metadata-modules/flat-entity/services/workspace-many-or-all-flat-entity-maps-cache.service';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { FieldPermissionService } from 'src/engine/metadata-modules/object-permission/field-permission/field-permission.service';
import { PermissionsExceptionCode } from 'src/engine/permissions/permissions.exception';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { WorkspaceMigrationValidateBuildAndRunService } from 'src/engine/workspace-manager/workspace-migration/services/workspace-migration-validate-build-and-run-service';

const WORKSPACE_ID = 'workspace-id';
const ROLE_ID = 'role-id';
const ROLE_UNIVERSAL_IDENTIFIER = '22222222-2222-4222-8222-222222222222';
const OBJECT_METADATA_ID = 'object-metadata-id';
const OBJECT_UNIVERSAL_IDENTIFIER = '55555555-5555-4555-8555-555555555555';
const FIELD_METADATA_ID = 'field-metadata-id';
const FIELD_UNIVERSAL_IDENTIFIER = '33333333-3333-4333-8333-333333333333';
const LABEL_FIELD_METADATA_ID = 'label-field-metadata-id';
const LABEL_FIELD_UNIVERSAL_IDENTIFIER = '44444444-4444-4444-8444-444444444444';
const SYSTEM_FIELD_METADATA_ID = 'system-field-metadata-id';
const SYSTEM_FIELD_UNIVERSAL_IDENTIFIER =
  '77777777-7777-4777-8777-777777777777';
const APPLICATION_UNIVERSAL_IDENTIFIER = '11111111-1111-4111-8111-111111111111';

const buildFlatEntityMaps = <
  TEntity extends { id: string; universalIdentifier: string },
>(
  entities: TEntity[],
): FlatEntityMaps<OrmFlatFieldMetadata> =>
  ({
    byUniversalIdentifier: Object.fromEntries(
      entities.map((entity) => [entity.universalIdentifier, entity]),
    ),
    universalIdentifierById: Object.fromEntries(
      entities.map((entity) => [entity.id, entity.universalIdentifier]),
    ),
    universalIdentifiersByApplicationId: {},
  }) as unknown as FlatEntityMaps<OrmFlatFieldMetadata>;

const flatRole = {
  id: ROLE_ID,
  universalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
};

const flatFieldMetadata = {
  id: FIELD_METADATA_ID,
  universalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
  objectMetadataId: OBJECT_METADATA_ID,
  name: 'annualRevenue',
  label: 'Annual revenue',
  type: 'CURRENCY',
  isNullable: true,
  isActive: true,
  isSystem: false,
  isCustom: false,
  applicationUniversalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
};

const flatLabelFieldMetadata = {
  ...flatFieldMetadata,
  id: LABEL_FIELD_METADATA_ID,
  universalIdentifier: LABEL_FIELD_UNIVERSAL_IDENTIFIER,
  name: 'name',
  label: 'Name',
  type: 'TEXT',
};

const flatSystemFieldMetadata = {
  ...flatFieldMetadata,
  id: SYSTEM_FIELD_METADATA_ID,
  universalIdentifier: SYSTEM_FIELD_UNIVERSAL_IDENTIFIER,
  name: 'createdAt',
  label: 'Created at',
  type: 'DATE_TIME',
  isSystem: true,
};

const flatObjectMetadata = {
  id: OBJECT_METADATA_ID,
  universalIdentifier: OBJECT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'company',
  isSystem: false,
  fieldIds: [FIELD_METADATA_ID, LABEL_FIELD_METADATA_ID],
  labelIdentifierFieldMetadataId: LABEL_FIELD_METADATA_ID,
};

type CurrentFieldPermission = {
  id: string;
  universalIdentifier: string;
  [property: string]: unknown;
};

const buildCurrentFieldPermission = (): CurrentFieldPermission => ({
  id: 'field-permission-id',
  workspaceId: WORKSPACE_ID,
  roleId: ROLE_ID,
  objectMetadataId: OBJECT_METADATA_ID,
  fieldMetadataId: FIELD_METADATA_ID,
  universalIdentifier: '66666666-6666-4666-8666-666666666666',
  applicationUniversalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  roleUniversalIdentifier: ROLE_UNIVERSAL_IDENTIFIER,
  objectMetadataUniversalIdentifier: OBJECT_UNIVERSAL_IDENTIFIER,
  fieldMetadataUniversalIdentifier: FIELD_UNIVERSAL_IDENTIFIER,
  rowLevelPermissionPredicateGroupUniversalIdentifier: null,
  rowLevelPermissionRuleUniversalIdentifier: null,
  sourceFieldMetadataUniversalIdentifier: null,
  canReadFieldValue: null,
  canUpdateFieldValue: null,
  restrictFieldValueToOwner: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('FieldPermissionService', () => {
  const validateBuildAndRunWorkspaceMigration = jest.fn();
  const getOrRecomputeManyOrAllFlatEntityMaps = jest.fn();
  const getOrRecompute = jest.fn();
  const findWorkspaceTwentyStandardAndCustomApplicationOrThrow = jest.fn();

  const buildService = async ({
    currentFieldPermissions = [],
  }: {
    currentFieldPermissions?: CurrentFieldPermission[];
  }) => {
    getOrRecomputeManyOrAllFlatEntityMaps.mockResolvedValue({
      flatRoleMaps: buildFlatEntityMaps([flatRole]),
      flatObjectMetadataMaps: buildFlatEntityMaps([flatObjectMetadata]),
      flatFieldMetadataMaps: buildFlatEntityMaps([
        flatFieldMetadata,
        flatLabelFieldMetadata,
        flatSystemFieldMetadata,
      ]),
      flatRowLevelPermissionPredicateGroupMaps: buildFlatEntityMaps([]),
    });
    getOrRecompute.mockImplementation((_workspaceId, keys: string[]) =>
      Promise.resolve(
        keys.includes('flatFieldPermissionMaps')
          ? {
              flatFieldPermissionMaps: buildFlatEntityMaps(
                currentFieldPermissions,
              ),
            }
          : {
              rolesPermissions: {
                [ROLE_ID]: { objects: { [OBJECT_METADATA_ID]: {} } },
              },
            },
      ),
    );
    validateBuildAndRunWorkspaceMigration.mockResolvedValue({
      status: 'success',
    });
    findWorkspaceTwentyStandardAndCustomApplicationOrThrow.mockResolvedValue({
      workspaceCustomFlatApplication: {
        universalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
      },
    });

    const module = await Test.createTestingModule({
      providers: [
        FieldPermissionService,
        {
          provide: WorkspaceMigrationValidateBuildAndRunService,
          useValue: { validateBuildAndRunWorkspaceMigration },
        },
        {
          provide: WorkspaceManyOrAllFlatEntityMapsCacheService,
          useValue: { getOrRecomputeManyOrAllFlatEntityMaps },
        },
        {
          provide: WorkspaceCacheService,
          useValue: {
            getOrRecompute,
            invalidateAndRecompute: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: ApplicationService,
          useValue: { findWorkspaceTwentyStandardAndCustomApplicationOrThrow },
        },
      ],
    }).compile();

    return module.get(FieldPermissionService);
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const upsert = (
    service: FieldPermissionService,
    fieldPermission: {
      fieldMetadataId?: string;
      canReadFieldValue?: boolean | null;
      canUpdateFieldValue?: boolean | null;
      restrictFieldValueToOwner?: boolean | null;
      rowLevelPermissionPredicateGroupId?: string;
    },
  ) =>
    service.upsertFieldPermissions({
      workspaceId: WORKSPACE_ID,
      input: {
        roleId: ROLE_ID,
        fieldPermissions: [
          {
            objectMetadataId: OBJECT_METADATA_ID,
            fieldMetadataId: FIELD_METADATA_ID,
            ...fieldPermission,
          },
        ],
      },
    });

  it('should create a row that only restricts the field to its creator', async () => {
    const service = await buildService({});

    await upsert(service, { restrictFieldValueToOwner: true });

    expect(
      validateBuildAndRunWorkspaceMigration.mock.calls[0][0]
        .allFlatEntityOperationByMetadataName.fieldPermission
        .flatEntityToCreate,
    ).toEqual([
      expect.objectContaining({
        canReadFieldValue: undefined,
        canUpdateFieldValue: undefined,
        restrictFieldValueToOwner: true,
      }),
    ]);
  });

  it('should delete the row once it restricts nothing anymore', async () => {
    const service = await buildService({
      currentFieldPermissions: [buildCurrentFieldPermission()],
    });

    await upsert(service, { restrictFieldValueToOwner: null });

    expect(
      validateBuildAndRunWorkspaceMigration.mock.calls[0][0]
        .allFlatEntityOperationByMetadataName.fieldPermission
        .flatEntityToDelete,
    ).toHaveLength(1);
  });

  it('should update the flag of an existing row', async () => {
    const service = await buildService({
      currentFieldPermissions: [
        { ...buildCurrentFieldPermission(), restrictFieldValueToOwner: null },
      ],
    });

    await upsert(service, { restrictFieldValueToOwner: true });

    expect(
      validateBuildAndRunWorkspaceMigration.mock.calls[0][0]
        .allFlatEntityOperationByMetadataName.fieldPermission
        .flatEntityToUpdate,
    ).toEqual([expect.objectContaining({ restrictFieldValueToOwner: true })]);
  });

  it('should reject a creator restriction on a row level permission rule', async () => {
    const service = await buildService({});

    await expect(
      upsert(service, {
        restrictFieldValueToOwner: true,
        rowLevelPermissionPredicateGroupId: 'predicate-group-id',
      }),
    ).rejects.toMatchObject({ code: PermissionsExceptionCode.INVALID_SETTING });
  });

  it('should reject a creator restriction on the label identifier', async () => {
    const service = await buildService({});

    await expect(
      upsert(service, {
        fieldMetadataId: LABEL_FIELD_METADATA_ID,
        restrictFieldValueToOwner: true,
      }),
    ).rejects.toMatchObject({ code: PermissionsExceptionCode.INVALID_SETTING });
  });

  it('should reject a record owner restriction on a system field', async () => {
    const service = await buildService({});

    await expect(
      upsert(service, {
        fieldMetadataId: SYSTEM_FIELD_METADATA_ID,
        restrictFieldValueToOwner: true,
      }),
    ).rejects.toMatchObject({ code: PermissionsExceptionCode.INVALID_SETTING });
  });
});

import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType } from 'twenty-shared/types';
import { type DataSource } from 'typeorm';

import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordOwnerInheritanceEntity } from 'src/engine/core-modules/record-ownership/record-owner-inheritance.entity';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type SyncableFlatEntity } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-from.type';
import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { TWENTY_STANDARD_APPLICATION } from 'src/engine/workspace-manager/twenty-standard-application/constants/twenty-standard-applications';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const WORKSPACE_ID = '11111111-1111-4111-8111-111111111111';
const WORKSPACE_MEMBER_ID = 'workspace-member-id';
const COMPANY_OBJECT_ID = 'company-object-id';
const OPPORTUNITY_OBJECT_ID = 'opportunity-object-id';
const RECORD_OWNER_OBJECT_ID = 'record-owner-object-id';
const OPPORTUNITY_COMPANY_FIELD_ID = 'opportunity-company-field-id';
const RECORD_OWNER_TARGET_COMPANY_FIELD_ID =
  'record-owner-target-company-field-id';
const RECORD_OWNER_TARGET_OPPORTUNITY_FIELD_ID =
  'record-owner-target-opportunity-field-id';
const RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID =
  'record-owner-workspace-member-field-id';
const RECORD_OWNER_MORPH_ID =
  STANDARD_OBJECTS.recordOwner.morphIds.targetMorphId.morphId;

const buildFlatEntityMaps = <TEntity extends SyncableFlatEntity>(
  entities: TEntity[],
): FlatEntityMaps<TEntity> =>
  ({
    byUniversalIdentifier: Object.fromEntries(
      entities.map((entity) => [entity.universalIdentifier, entity]),
    ),
    universalIdentifierById: Object.fromEntries(
      entities.map((entity) => [entity.id, entity.universalIdentifier]),
    ),
    universalIdentifiersByApplicationId: {},
  }) as unknown as FlatEntityMaps<TEntity>;

const buildObjectMetadata = ({
  id,
  nameSingular,
  universalIdentifier,
  fieldIds,
  isSystem = false,
}: {
  id: string;
  nameSingular: string;
  universalIdentifier: string;
  fieldIds: string[];
  isSystem?: boolean;
}) =>
  ({
    id,
    nameSingular,
    namePlural: `${nameSingular}s`,
    universalIdentifier,
    applicationUniversalIdentifier:
      TWENTY_STANDARD_APPLICATION.universalIdentifier,
    isSystem,
    fieldIds,
    labelIdentifierFieldMetadataId: null,
    imageIdentifierFieldMetadataId: null,
  }) as unknown as FlatObjectMetadata;

const buildRelationField = ({
  id,
  universalIdentifier,
  objectMetadataId,
  name,
  relationTargetObjectMetadataId,
  morphId = null,
  settings = { relationType: RelationType.MANY_TO_ONE },
}: {
  id: string;
  universalIdentifier: string;
  objectMetadataId: string;
  name: string;
  relationTargetObjectMetadataId: string;
  morphId?: string | null;
  settings?: Record<string, unknown>;
}) =>
  ({
    id,
    universalIdentifier,
    objectMetadataId,
    name,
    type: FieldMetadataType.RELATION,
    isActive: true,
    morphId,
    relationTargetObjectMetadataId,
    settings,
  }) as unknown as OrmFlatFieldMetadata;

const buildService = ({
  isSourceOwned = true,
}: {
  isSourceOwned?: boolean;
} = {}) => {
  const objects = [
    buildObjectMetadata({
      id: COMPANY_OBJECT_ID,
      nameSingular: 'company',
      universalIdentifier: STANDARD_OBJECTS.company.universalIdentifier,
      fieldIds: [],
    }),
    buildObjectMetadata({
      id: OPPORTUNITY_OBJECT_ID,
      nameSingular: 'opportunity',
      universalIdentifier: STANDARD_OBJECTS.opportunity.universalIdentifier,
      fieldIds: [OPPORTUNITY_COMPANY_FIELD_ID],
    }),
    buildObjectMetadata({
      id: RECORD_OWNER_OBJECT_ID,
      nameSingular: 'recordOwner',
      universalIdentifier: STANDARD_OBJECTS.recordOwner.universalIdentifier,
      fieldIds: [
        RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
        RECORD_OWNER_TARGET_COMPANY_FIELD_ID,
        RECORD_OWNER_TARGET_OPPORTUNITY_FIELD_ID,
      ],
      isSystem: true,
    }),
  ];
  const fields = [
    buildRelationField({
      id: OPPORTUNITY_COMPANY_FIELD_ID,
      universalIdentifier: 'opportunity-company-field-uid',
      objectMetadataId: OPPORTUNITY_OBJECT_ID,
      name: 'company',
      relationTargetObjectMetadataId: COMPANY_OBJECT_ID,
    }),
    buildRelationField({
      id: RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
      universalIdentifier: 'record-owner-workspace-member-field-uid',
      objectMetadataId: RECORD_OWNER_OBJECT_ID,
      name: 'workspaceMember',
      relationTargetObjectMetadataId: 'workspace-member-object-id',
      settings: { relationType: RelationType.MANY_TO_ONE },
    }),
    buildRelationField({
      id: RECORD_OWNER_TARGET_COMPANY_FIELD_ID,
      universalIdentifier: 'record-owner-target-company-field-uid',
      objectMetadataId: RECORD_OWNER_OBJECT_ID,
      name: 'targetCompany',
      relationTargetObjectMetadataId: COMPANY_OBJECT_ID,
      morphId: RECORD_OWNER_MORPH_ID,
    }),
    buildRelationField({
      id: RECORD_OWNER_TARGET_OPPORTUNITY_FIELD_ID,
      universalIdentifier: 'record-owner-target-opportunity-field-uid',
      objectMetadataId: RECORD_OWNER_OBJECT_ID,
      name: 'targetOpportunity',
      relationTargetObjectMetadataId: OPPORTUNITY_OBJECT_ID,
      morphId: RECORD_OWNER_MORPH_ID,
    }),
  ];
  const dataSource = {
    query: jest.fn(async (sql: string) => {
      if (
        sql.includes('"recordOwner"') &&
        sql.includes('"targetOpportunityId" AS "recordId"')
      ) {
        return [];
      }

      if (
        sql.includes('"opportunity"') &&
        sql.includes('"companyId"::text AS "sourceRecordId"')
      ) {
        return [{ recordId: 'opportunity-1', sourceRecordId: 'company-1' }];
      }

      if (
        sql.includes('WHERE "id" = ANY($1::uuid[])') &&
        sql.includes('"company"')
      ) {
        return [{ recordId: 'company-1' }];
      }

      if (
        sql.includes('"recordOwner"') &&
        sql.includes('"targetCompanyId" AS "recordId"')
      ) {
        return isSourceOwned
          ? [{ recordId: 'company-1', workspaceMemberId: WORKSPACE_MEMBER_ID }]
          : [];
      }

      return [];
    }),
  };
  const workspaceCacheService = {
    getOrRecompute: jest.fn(async () => ({
      flatObjectMetadataMaps: buildFlatEntityMaps(objects),
      flatFieldMetadataMapsOrm: buildFlatEntityMaps(fields),
      recordOwnerInheritanceMaps: {
        relationFieldMetadataIdsByTargetObjectMetadataId: {
          [OPPORTUNITY_OBJECT_ID]: [OPPORTUNITY_COMPANY_FIELD_ID],
        },
      },
    })),
  };

  const service = new RecordOwnershipService(
    dataSource as unknown as DataSource,
    {} as unknown as WorkspaceScopedRepository<RecordOwnerFieldEntity>,
    {} as unknown as WorkspaceScopedRepository<RecordOwnerInheritanceEntity>,
    workspaceCacheService as unknown as WorkspaceCacheService,
  );

  return { service, dataSource };
};

describe('RecordOwnershipService owner inheritance', () => {
  it('inherits owners one hop through the configured relation', async () => {
    const { service } = buildService();

    const workspaceMemberIdsByRecordId =
      await service.findRecordOwnerWorkspaceMemberIds({
        workspaceId: WORKSPACE_ID,
        objectMetadataId: OPPORTUNITY_OBJECT_ID,
        recordIds: ['opportunity-1'],
      });

    expect(workspaceMemberIdsByRecordId.get('opportunity-1')).toEqual(
      new Set([WORKSPACE_MEMBER_ID]),
    );
  });

  it('does not inherit owners when the source record has no owner', async () => {
    const { service } = buildService({ isSourceOwned: false });

    const workspaceMemberIdsByRecordId =
      await service.findRecordOwnerWorkspaceMemberIds({
        workspaceId: WORKSPACE_ID,
        objectMetadataId: OPPORTUNITY_OBJECT_ID,
        recordIds: ['opportunity-1'],
      });

    expect(workspaceMemberIdsByRecordId.get('opportunity-1')).toBeUndefined();
  });
});

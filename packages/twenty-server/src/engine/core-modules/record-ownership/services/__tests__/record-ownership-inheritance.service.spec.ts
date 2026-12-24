import { type DataSource } from 'typeorm';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType } from 'twenty-shared/types';
import { computeSupportedRecordKey } from 'twenty-shared/utils';

import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordSupporterInheritanceEntity } from 'src/engine/core-modules/record-ownership/record-supporter-inheritance.entity';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type SyncableFlatEntity } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-from.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { TWENTY_STANDARD_APPLICATION } from 'src/engine/workspace-manager/twenty-standard-application/constants/twenty-standard-applications';
import { type WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const WORKSPACE_ID = '11111111-1111-4111-8111-111111111111';
const CURRENT_MEMBER_ID = 'current-member-id';
const MANAGER_ID = 'manager-id';
const OTHER_MANAGER_ID = 'other-manager-id';
const COMPANY_OBJECT_ID = 'company-object-id';
const OPPORTUNITY_OBJECT_ID = 'opportunity-object-id';
const SUPPORTER_OBJECT_ID = 'supporter-object-id';
const WORKSPACE_MEMBER_OBJECT_ID = 'workspace-member-object-id';
const COMPANY_OWNER_FIELD_ID = 'company-owner-field-id';
const OPPORTUNITY_COMPANY_FIELD_ID = 'opportunity-company-field-id';
const SUPPORTER_TARGET_COMPANY_FIELD_ID = 'supporter-target-company-field-id';
const SUPPORTER_TARGET_OPPORTUNITY_FIELD_ID =
  'supporter-target-opportunity-field-id';
const SUPPORTER_TARGET_MORPH_ID =
  STANDARD_OBJECTS.supporter.morphIds.targetMorphId.morphId;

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
}: {
  id: string;
  universalIdentifier: string;
  objectMetadataId: string;
  name: string;
  relationTargetObjectMetadataId: string;
  morphId?: string | null;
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
    settings: { relationType: RelationType.MANY_TO_ONE },
  }) as unknown as OrmFlatFieldMetadata;

const buildService = ({
  opportunityOwnerId = MANAGER_ID,
  sourceOwnerId = MANAGER_ID,
}: {
  opportunityOwnerId?: string;
  sourceOwnerId?: string;
} = {}) => {
  const objects = [
    buildObjectMetadata({
      id: COMPANY_OBJECT_ID,
      nameSingular: 'company',
      universalIdentifier: STANDARD_OBJECTS.company.universalIdentifier,
      fieldIds: [COMPANY_OWNER_FIELD_ID],
    }),
    buildObjectMetadata({
      id: OPPORTUNITY_OBJECT_ID,
      nameSingular: 'opportunity',
      universalIdentifier: STANDARD_OBJECTS.opportunity.universalIdentifier,
      fieldIds: [OPPORTUNITY_COMPANY_FIELD_ID],
    }),
    buildObjectMetadata({
      id: SUPPORTER_OBJECT_ID,
      nameSingular: 'supporter',
      universalIdentifier: STANDARD_OBJECTS.supporter.universalIdentifier,
      fieldIds: [
        SUPPORTER_TARGET_COMPANY_FIELD_ID,
        SUPPORTER_TARGET_OPPORTUNITY_FIELD_ID,
      ],
      isSystem: true,
    }),
    buildObjectMetadata({
      id: WORKSPACE_MEMBER_OBJECT_ID,
      nameSingular: 'workspaceMember',
      universalIdentifier: STANDARD_OBJECTS.workspaceMember.universalIdentifier,
      fieldIds: [],
      isSystem: true,
    }),
  ];
  const fields = [
    buildRelationField({
      id: COMPANY_OWNER_FIELD_ID,
      universalIdentifier: 'company-owner-field-uid',
      objectMetadataId: COMPANY_OBJECT_ID,
      name: 'accountOwner',
      relationTargetObjectMetadataId: WORKSPACE_MEMBER_OBJECT_ID,
    }),
    buildRelationField({
      id: OPPORTUNITY_COMPANY_FIELD_ID,
      universalIdentifier: 'opportunity-company-field-uid',
      objectMetadataId: OPPORTUNITY_OBJECT_ID,
      name: 'company',
      relationTargetObjectMetadataId: COMPANY_OBJECT_ID,
    }),
    buildRelationField({
      id: SUPPORTER_TARGET_COMPANY_FIELD_ID,
      universalIdentifier: 'supporter-target-company-field-uid',
      objectMetadataId: SUPPORTER_OBJECT_ID,
      name: 'targetCompany',
      relationTargetObjectMetadataId: COMPANY_OBJECT_ID,
      morphId: SUPPORTER_TARGET_MORPH_ID,
    }),
    buildRelationField({
      id: SUPPORTER_TARGET_OPPORTUNITY_FIELD_ID,
      universalIdentifier: 'supporter-target-opportunity-field-uid',
      objectMetadataId: SUPPORTER_OBJECT_ID,
      name: 'targetOpportunity',
      relationTargetObjectMetadataId: OPPORTUNITY_OBJECT_ID,
      morphId: SUPPORTER_TARGET_MORPH_ID,
    }),
  ];
  const dataSource = {
    query: jest.fn(async (sql: string, parameters: unknown[]) => {
      if (
        sql.includes('"supporter"') &&
        sql.includes('"targetOpportunityId"')
      ) {
        return [];
      }

      if (
        sql.includes('"supporter"') &&
        sql.includes('"targetCompanyId"') &&
        parameters[0] === CURRENT_MEMBER_ID
      ) {
        return [{ recordId: 'company-1' }];
      }

      if (sql.includes('"opportunity"')) {
        return [
          {
            recordId: 'opportunity-1',
            sourceRecordId: 'company-1',
            ownerId: opportunityOwnerId,
          },
        ];
      }

      if (sql.includes('"company"')) {
        return [{ recordId: 'company-1', ownerId: sourceOwnerId }];
      }

      return [];
    }),
  };
  const workspaceCacheService = {
    getOrRecompute: jest.fn(async () => ({
      flatObjectMetadataMaps: buildFlatEntityMaps(objects),
      flatFieldMetadataMapsOrm: buildFlatEntityMaps(fields),
      recordOwnerFieldMaps: { ownerFieldMetadataIdByObjectMetadataId: {} },
      recordSupporterInheritanceMaps: {
        relationFieldMetadataIdsByTargetObjectMetadataId: {
          [OPPORTUNITY_OBJECT_ID]: [OPPORTUNITY_COMPANY_FIELD_ID],
        },
      },
    })),
  };

  const service = new RecordOwnershipService(
    dataSource as unknown as DataSource,
    {} as unknown as WorkspaceScopedRepository<RecordOwnerFieldEntity>,
    {} as unknown as WorkspaceScopedRepository<RecordSupporterInheritanceEntity>,
    workspaceCacheService as unknown as WorkspaceCacheService,
  );

  return { service, dataSource };
};

describe('RecordOwnershipService supporter inheritance', () => {
  it('inherits supporter status one hop through the configured relation when owners match', async () => {
    const { service } = buildService();

    const supportedRecordKeys = await service.findSupportedRecordKeys({
      workspaceId: WORKSPACE_ID,
      workspaceMemberId: CURRENT_MEMBER_ID,
      recordReferences: [
        {
          objectMetadataId: OPPORTUNITY_OBJECT_ID,
          recordIds: ['opportunity-1'],
        },
      ],
    });

    expect(
      supportedRecordKeys.has(
        computeSupportedRecordKey({
          objectMetadataId: OPPORTUNITY_OBJECT_ID,
          recordId: 'opportunity-1',
        }),
      ),
    ).toBe(true);
  });

  it('does not inherit supporter status when the related record has another owner', async () => {
    const { service } = buildService({
      opportunityOwnerId: OTHER_MANAGER_ID,
      sourceOwnerId: MANAGER_ID,
    });

    const supportedRecordKeys = await service.findSupportedRecordKeys({
      workspaceId: WORKSPACE_ID,
      workspaceMemberId: CURRENT_MEMBER_ID,
      recordReferences: [
        {
          objectMetadataId: OPPORTUNITY_OBJECT_ID,
          recordIds: ['opportunity-1'],
        },
      ],
    });

    expect(
      supportedRecordKeys.has(
        computeSupportedRecordKey({
          objectMetadataId: OPPORTUNITY_OBJECT_ID,
          recordId: 'opportunity-1',
        }),
      ),
    ).toBe(false);
  });
});

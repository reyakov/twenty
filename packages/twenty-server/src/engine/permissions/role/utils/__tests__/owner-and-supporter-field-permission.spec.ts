import {
  FieldMetadataType,
  type ObjectRecord,
  RelationType,
} from 'twenty-shared/types';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { maskRestrictedFields } from 'src/engine/api/common/utils/mask-restricted-fields.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { assertRestrictedColumnsAreNotUpdatedOrThrow } from 'src/engine/permissions/internal/field-access/utils/assert-restricted-columns-are-not-updated-or-throw.util';
import { computeRoleRecordsPermissions } from 'src/engine/permissions/role/utils/compute-role-records-permissions.util';

const COMPANY_OBJECT_ID = 'company-object-id';
const WORKSPACE_MEMBER_OBJECT_ID = 'workspace-member-object-id';
const COMPANY_RECORD_ID = 'company-record-id';

const NAME_FIELD_ID = 'company-name-field-id';
const ANNUAL_REVENUE_FIELD_ID = 'company-annual-revenue-field-id';
const EMPLOYEES_FIELD_ID = 'company-employees-field-id';
const ACCOUNT_OWNER_FIELD_ID = 'company-account-owner-field-id';
const MEMBER_NAME_FIELD_ID = 'workspace-member-name-field-id';

const OWNER_ID = 'owner-workspace-member-id';
const SUPPORTER_ID = 'supporter-workspace-member-id';
const OTHER_MEMBER_ID = 'other-workspace-member-id';

const ANNUAL_REVENUE_VALUE = 300000000;
const EMPLOYEES_VALUE = 42;

const buildFlatEntityMaps = (
  entities: { id: string; universalIdentifier: string }[],
) => ({
  byUniversalIdentifier: Object.fromEntries(
    entities.map((entity) => [entity.universalIdentifier, entity]),
  ),
  universalIdentifierById: Object.fromEntries(
    entities.map((entity) => [entity.id, entity.universalIdentifier]),
  ),
  universalIdentifiersByApplicationId: {},
});

const companyFields = [
  {
    id: NAME_FIELD_ID,
    universalIdentifier: 'company-name-field-universal-identifier',
    objectMetadataId: COMPANY_OBJECT_ID,
    name: 'name',
    type: FieldMetadataType.TEXT,
  },
  {
    id: ANNUAL_REVENUE_FIELD_ID,
    universalIdentifier: 'company-annual-revenue-field-universal-identifier',
    objectMetadataId: COMPANY_OBJECT_ID,
    name: 'annualRevenue',
    type: FieldMetadataType.NUMBER,
  },
  {
    id: EMPLOYEES_FIELD_ID,
    universalIdentifier: 'company-employees-field-universal-identifier',
    objectMetadataId: COMPANY_OBJECT_ID,
    name: 'employees',
    type: FieldMetadataType.NUMBER,
  },
  {
    id: ACCOUNT_OWNER_FIELD_ID,
    universalIdentifier: 'company-account-owner-field-universal-identifier',
    objectMetadataId: COMPANY_OBJECT_ID,
    name: 'accountOwner',
    type: FieldMetadataType.RELATION,
    relationTargetObjectMetadataId: WORKSPACE_MEMBER_OBJECT_ID,
    settings: { relationType: RelationType.MANY_TO_ONE },
  },
].map((field) => ({
  ...field,
  label: field.name,
  isNullable: true,
  isActive: true,
})) as unknown as OrmFlatFieldMetadata[];

const memberFields = [
  {
    id: MEMBER_NAME_FIELD_ID,
    universalIdentifier: 'workspace-member-name-field-universal-identifier',
    objectMetadataId: WORKSPACE_MEMBER_OBJECT_ID,
    name: 'name',
    type: FieldMetadataType.FULL_NAME,
    label: 'name',
    isNullable: true,
    isActive: true,
    settings: null,
    relationTargetObjectMetadataId: null,
  },
] as unknown as OrmFlatFieldMetadata[];

const companyObjectMetadata = {
  id: COMPANY_OBJECT_ID,
  universalIdentifier: 'company-universal-identifier',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: NAME_FIELD_ID,
  fieldIds: companyFields.map(({ id }) => id),
} as unknown as FlatObjectMetadata;

const workspaceMemberObjectMetadata = {
  id: WORKSPACE_MEMBER_OBJECT_ID,
  universalIdentifier: 'workspace-member-universal-identifier',
  nameSingular: 'workspaceMember',
  labelIdentifierFieldMetadataId: MEMBER_NAME_FIELD_ID,
  fieldIds: memberFields.map(({ id }) => id),
} as unknown as FlatObjectMetadata;

const flatObjectMetadataMaps = buildFlatEntityMaps([
  companyObjectMetadata,
  workspaceMemberObjectMetadata,
]) as unknown as FlatEntityMaps<FlatObjectMetadata>;
const flatFieldMetadataMaps = buildFlatEntityMaps([
  ...companyFields,
  ...memberFields,
]) as unknown as FlatEntityMaps<OrmFlatFieldMetadata>;

const selection: CommonSelection = {
  columns: { name: true, annualRevenue: true, employees: true },
  aggregates: {},
  relations: {},
};

const roleRecordsPermissions = computeRoleRecordsPermissions({
  roleDefinition: {
    canCreateAllObjectRecords: false,
    canReadAllObjectRecords: true,
    canUpdateAllObjectRecords: true,
    canSoftDeleteAllObjectRecords: false,
    canDestroyAllObjectRecords: false,
    isPermissionFlagGranted: () => true,
    isPrincipalBaseAccessRole: false,
    objectPermissions: [],
    fieldPermissions: [
      {
        objectMetadataId: COMPANY_OBJECT_ID,
        fieldMetadataId: ANNUAL_REVENUE_FIELD_ID,
        rowLevelPermissionRuleId: null,
        sourceFieldMetadataId: null,
        canReadFieldValue: null,
        canUpdateFieldValue: null,
        restrictFieldValueToOwner: true,
        restrictFieldValueToOwnerAndSupporter: null,
      },
      {
        objectMetadataId: COMPANY_OBJECT_ID,
        fieldMetadataId: EMPLOYEES_FIELD_ID,
        rowLevelPermissionRuleId: null,
        sourceFieldMetadataId: null,
        canReadFieldValue: null,
        canUpdateFieldValue: null,
        restrictFieldValueToOwner: null,
        restrictFieldValueToOwnerAndSupporter: true,
      },
    ],
    rowLevelPermissionRules: [],
    rowLevelPermissionPredicates: [],
    rowLevelPermissionPredicateGroups: [],
  },
  objectMetadataCollection: [companyObjectMetadata],
  resolveMorphRelationPermissionFieldIds: (fieldMetadataId) => [
    fieldMetadataId,
  ],
}).objects[COMPANY_OBJECT_ID];

const ownerRestrictedFieldMetadataIds = new Set(
  roleRecordsPermissions?.ownerRestrictedFields ?? [],
);
const ownerAndSupporterRestrictedFieldMetadataIds = new Set(
  roleRecordsPermissions?.ownerAndSupporterRestrictedFields ?? [],
);

const buildCompanyRecord = ({
  ownerWorkspaceMemberId,
  creatorWorkspaceMemberId = OTHER_MEMBER_ID,
}: {
  ownerWorkspaceMemberId?: string;
  creatorWorkspaceMemberId?: string;
}): ObjectRecord => ({
  id: COMPANY_RECORD_ID,
  name: 'Acme',
  annualRevenue: ANNUAL_REVENUE_VALUE,
  employees: EMPLOYEES_VALUE,
  createdByWorkspaceMemberId: creatorWorkspaceMemberId,
  ...(ownerWorkspaceMemberId ? { accountOwnerId: ownerWorkspaceMemberId } : {}),
});

const maskCompany = async ({
  viewerWorkspaceMemberId,
  ownerWorkspaceMemberId,
  supporterWorkspaceMemberIds = [],
  creatorWorkspaceMemberId,
}: {
  viewerWorkspaceMemberId?: string;
  ownerWorkspaceMemberId?: string;
  supporterWorkspaceMemberIds?: string[];
  creatorWorkspaceMemberId?: string;
}) => {
  const record = buildCompanyRecord({
    ownerWorkspaceMemberId,
    creatorWorkspaceMemberId,
  });

  await maskRestrictedFields({
    records: [record],
    flatObjectMetadata: companyObjectMetadata,
    selection,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerRestrictedFieldMetadataIds,
    ownerAndSupporterRestrictedFieldMetadataIds,
    ownerFieldMetadataIdByObjectMetadataId: {},
    findSupportedRecordKeys: async () =>
      new Set(
        supporterWorkspaceMemberIds.includes(viewerWorkspaceMemberId ?? '')
          ? [`${COMPANY_OBJECT_ID}:${COMPANY_RECORD_ID}`]
          : [],
      ),
    currentWorkspaceMemberId: viewerWorkspaceMemberId,
  });

  return record;
};

const buildUpdates = (
  setColumns: Record<string, unknown>,
  rawRecordBefore: Record<string, unknown> = {},
) => [
  {
    rawRecordBefore: {
      id: COMPANY_RECORD_ID,
      ...rawRecordBefore,
    } as ObjectRecord,
    setColumns,
  },
];

const formatRecords = (rawRecords: ObjectRecord[]): ObjectRecord[] =>
  rawRecords.map((rawRecord) => ({
    ...rawRecord,
    id: COMPANY_RECORD_ID,
    accountOwnerId: OWNER_ID,
    createdByWorkspaceMemberId: OTHER_MEMBER_ID,
  }));

const assertUpdate = ({
  viewerWorkspaceMemberId,
  isSupporter,
  setColumns,
  rawRecordBefore,
}: {
  viewerWorkspaceMemberId: string;
  isSupporter: boolean;
  setColumns: Record<string, unknown>;
  rawRecordBefore?: Record<string, unknown>;
}) =>
  assertRestrictedColumnsAreNotUpdatedOrThrow({
    updates: buildUpdates(setColumns, rawRecordBefore),
    flatObjectMetadata: companyObjectMetadata,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps:
      flatFieldMetadataMaps as unknown as FlatEntityMaps<FlatFieldMetadata>,
    ownerRestrictedFieldMetadataIds,
    ownerAndSupporterRestrictedFieldMetadataIds,
    ownerFieldMetadataIdByObjectMetadataId: {},
    supportedRecordKeys: new Set(
      isSupporter ? [`${COMPANY_OBJECT_ID}:${COMPANY_RECORD_ID}`] : [],
    ),
    formatRecords,
    currentWorkspaceMemberId: viewerWorkspaceMemberId,
  });

describe('owner and supporter field permission', () => {
  it('computes separate owner-only and owner-and-supporter restricted field lists', () => {
    expect(roleRecordsPermissions).toMatchObject({
      ownerRestrictedFields: [ANNUAL_REVENUE_FIELD_ID],
      ownerAndSupporterRestrictedFields: [EMPLOYEES_FIELD_ID],
    });
  });

  describe('read visibility', () => {
    it('shows both restricted fields to the owner', async () => {
      const record = await maskCompany({
        viewerWorkspaceMemberId: OWNER_ID,
        ownerWorkspaceMemberId: OWNER_ID,
      });

      expect(record).toMatchObject({
        annualRevenue: ANNUAL_REVENUE_VALUE,
        employees: EMPLOYEES_VALUE,
      });
    });

    it('shows the owner-and-supporter field but not the owner-only field to a supporter', async () => {
      const record = await maskCompany({
        viewerWorkspaceMemberId: SUPPORTER_ID,
        ownerWorkspaceMemberId: OWNER_ID,
        supporterWorkspaceMemberIds: [SUPPORTER_ID],
      });

      expect(record).toMatchObject({
        annualRevenue: null,
        employees: EMPLOYEES_VALUE,
        name: 'Acme',
      });
    });

    it('hides both restricted fields from a member who is neither owner nor supporter', async () => {
      const record = await maskCompany({
        viewerWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: OWNER_ID,
      });

      expect(record).toMatchObject({
        annualRevenue: null,
        employees: null,
        name: 'Acme',
      });
    });

    it('treats the record creator as the owner when nobody owns the record', async () => {
      const record = await maskCompany({
        viewerWorkspaceMemberId: OTHER_MEMBER_ID,
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      expect(record).toMatchObject({
        annualRevenue: ANNUAL_REVENUE_VALUE,
        employees: EMPLOYEES_VALUE,
      });
    });

    it('hides both restricted fields when the caller is not a workspace member', async () => {
      const record = await maskCompany({
        ownerWorkspaceMemberId: OWNER_ID,
      });

      expect(record).toMatchObject({
        annualRevenue: null,
        employees: null,
      });
    });
  });

  describe('update permission', () => {
    it('lets the owner update both restricted fields', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OWNER_ID,
          isSupporter: false,
          setColumns: { annualRevenue: 400, employees: 50 },
        }),
      ).not.toThrow();
    });

    it('lets a supporter update the owner-and-supporter field but not the owner-only field', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: SUPPORTER_ID,
          isSupporter: true,
          setColumns: { employees: 50 },
        }),
      ).not.toThrow();

      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: SUPPORTER_ID,
          isSupporter: true,
          setColumns: { annualRevenue: 400 },
        }),
      ).toThrow('owned by another user');
    });

    it('rejects a changed owner-and-supporter field from a member who is neither owner nor supporter', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OTHER_MEMBER_ID,
          isSupporter: false,
          setColumns: { employees: 50 },
        }),
      ).toThrow('neither owner nor supporter');
    });

    it('allows an unchanged owner-and-supporter field in the payload for such a member', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OTHER_MEMBER_ID,
          isSupporter: false,
          setColumns: { employees: EMPLOYEES_VALUE },
          rawRecordBefore: { employees: EMPLOYEES_VALUE },
        }),
      ).not.toThrow();
    });
  });
});

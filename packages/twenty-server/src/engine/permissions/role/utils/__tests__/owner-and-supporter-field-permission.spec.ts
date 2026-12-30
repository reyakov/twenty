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
const RECORD_OWNER_OBJECT_ID = 'record-owner-object-id';
const COMPANY_RECORD_ID = 'company-record-id';

const NAME_FIELD_ID = 'company-name-field-id';
const ANNUAL_REVENUE_FIELD_ID = 'company-annual-revenue-field-id';
const EMPLOYEES_FIELD_ID = 'company-employees-field-id';
const ACCOUNT_OWNER_FIELD_ID = 'company-account-owner-field-id';

const OWNER_ID = 'owner-workspace-member-id';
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
    relationTargetObjectMetadataId: RECORD_OWNER_OBJECT_ID,
    settings: { relationType: RelationType.ONE_TO_MANY },
  },
].map((field) => ({
  ...field,
  label: field.name,
  isNullable: true,
  isActive: true,
})) as unknown as OrmFlatFieldMetadata[];

const companyObjectMetadata = {
  id: COMPANY_OBJECT_ID,
  universalIdentifier: 'company-universal-identifier',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: NAME_FIELD_ID,
  fieldIds: companyFields.map(({ id }) => id),
} as unknown as FlatObjectMetadata;

const flatObjectMetadataMaps = buildFlatEntityMaps([
  companyObjectMetadata,
]) as unknown as FlatEntityMaps<FlatObjectMetadata>;
const flatFieldMetadataMaps = buildFlatEntityMaps(
  companyFields,
) as unknown as FlatEntityMaps<OrmFlatFieldMetadata>;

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
      },
      {
        objectMetadataId: COMPANY_OBJECT_ID,
        fieldMetadataId: EMPLOYEES_FIELD_ID,
        rowLevelPermissionRuleId: null,
        sourceFieldMetadataId: null,
        canReadFieldValue: null,
        canUpdateFieldValue: null,
        restrictFieldValueToOwner: true,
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
  ...(ownerWorkspaceMemberId
    ? { __ownerWorkspaceMemberIds: [ownerWorkspaceMemberId] }
    : {}),
});

const maskCompany = async ({
  viewerWorkspaceMemberId,
  ownerWorkspaceMemberId,
  creatorWorkspaceMemberId,
}: {
  viewerWorkspaceMemberId?: string;
  ownerWorkspaceMemberId?: string;
  creatorWorkspaceMemberId?: string;
}) => {
  const record = buildCompanyRecord({
    ownerWorkspaceMemberId,
    creatorWorkspaceMemberId,
  });
  const ownerWorkspaceMemberIdsByRecordId = new Map<
    string,
    ReadonlySet<string>
  >();

  if (ownerWorkspaceMemberId) {
    ownerWorkspaceMemberIdsByRecordId.set(
      COMPANY_RECORD_ID,
      new Set([ownerWorkspaceMemberId]),
    );
  }

  await maskRestrictedFields({
    records: [record],
    flatObjectMetadata: companyObjectMetadata,
    selection,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerRestrictedFieldMetadataIds,
    findOwnerWorkspaceMemberIdsByRecordId: async () =>
      ownerWorkspaceMemberIdsByRecordId as Map<string, Set<string>>,
    currentWorkspaceMemberId: viewerWorkspaceMemberId,
  });

  return record;
};

const assertUpdate = ({
  viewerWorkspaceMemberId,
  ownerWorkspaceMemberId,
  setColumns,
  rawRecordBefore = { id: COMPANY_RECORD_ID },
}: {
  viewerWorkspaceMemberId: string;
  ownerWorkspaceMemberId?: string;
  setColumns: Record<string, unknown>;
  rawRecordBefore?: ObjectRecord;
}) =>
  assertRestrictedColumnsAreNotUpdatedOrThrow({
    updates: [
      {
        rawRecordBefore,
        setColumns,
      },
    ],
    flatObjectMetadata: companyObjectMetadata,
    flatFieldMetadataMaps:
      flatFieldMetadataMaps as unknown as FlatEntityMaps<FlatFieldMetadata>,
    ownerRestrictedFieldMetadataIds,
    ownerWorkspaceMemberIdsByRecordId: new Map(
      ownerWorkspaceMemberId
        ? [[COMPANY_RECORD_ID, new Set([ownerWorkspaceMemberId])]]
        : [],
    ),
    formatRecords: (rawRecords) =>
      rawRecords.map((rawRecord) => ({
        ...rawRecord,
        id: COMPANY_RECORD_ID,
        createdByWorkspaceMemberId: OTHER_MEMBER_ID,
      })),
    currentWorkspaceMemberId: viewerWorkspaceMemberId,
  });

describe('owner field permission', () => {
  it('computes both restricted fields as owner restricted', () => {
    expect(roleRecordsPermissions).toMatchObject({
      ownerRestrictedFields: [ANNUAL_REVENUE_FIELD_ID, EMPLOYEES_FIELD_ID],
    });
  });

  describe('read visibility', () => {
    it('shows both restricted fields to an owner', async () => {
      const record = await maskCompany({
        viewerWorkspaceMemberId: OWNER_ID,
        ownerWorkspaceMemberId: OWNER_ID,
      });

      expect(record).toMatchObject({
        annualRevenue: ANNUAL_REVENUE_VALUE,
        employees: EMPLOYEES_VALUE,
      });
    });

    it('hides both restricted fields from a member who is not an owner', async () => {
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
    it('lets an owner update both restricted fields', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OWNER_ID,
          ownerWorkspaceMemberId: OWNER_ID,
          setColumns: { annualRevenue: 400, employees: 50 },
        }),
      ).not.toThrow();
    });

    it('rejects a changed restricted field from a member who is not an owner', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OTHER_MEMBER_ID,
          ownerWorkspaceMemberId: OWNER_ID,
          setColumns: { employees: 50 },
        }),
      ).toThrow('owned by another user');
    });

    it('allows an unchanged restricted field in the payload for a non-owner', () => {
      expect(() =>
        assertUpdate({
          viewerWorkspaceMemberId: OTHER_MEMBER_ID,
          ownerWorkspaceMemberId: OWNER_ID,
          setColumns: { employees: EMPLOYEES_VALUE },
          rawRecordBefore: {
            id: COMPANY_RECORD_ID,
            employees: EMPLOYEES_VALUE,
          },
        }),
      ).not.toThrow();
    });
  });
});

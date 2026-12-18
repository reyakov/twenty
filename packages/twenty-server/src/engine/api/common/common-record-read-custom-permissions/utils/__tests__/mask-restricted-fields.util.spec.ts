import {
  FieldMetadataType,
  type ObjectRecord,
  RelationType,
} from 'twenty-shared/types';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { maskRestrictedFields } from 'src/engine/api/common/common-record-read-custom-permissions/utils/mask-restricted-fields.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

const CURRENT_MEMBER_ID = 'current-member-id';
const OTHER_MEMBER_ID = 'other-member-id';

const COMPANY_OBJECT_ID = 'company-object-id';
const PERSON_OBJECT_ID = 'person-object-id';
const WORKSPACE_MEMBER_OBJECT_ID = 'workspace-member-object-id';

const COMPANY_RECORD_ID = 'company-record-id';
const PERSON_RECORD_ID = 'person-record-id';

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

const buildField = (
  overrides: Partial<OrmFlatFieldMetadata> & {
    id: string;
    name: string;
    type: FieldMetadataType;
  },
): OrmFlatFieldMetadata =>
  ({
    universalIdentifier: `${overrides.id}-universal-identifier`,
    objectMetadataId: COMPANY_OBJECT_ID,
    label: overrides.name,
    isNullable: true,
    isActive: true,
    settings: null,
    relationTargetObjectMetadataId: null,
    ...overrides,
  }) as unknown as OrmFlatFieldMetadata;

const NAME_FIELD_ID = 'name-field-id';
const ANNUAL_REVENUE_FIELD_ID = 'annual-revenue-field-id';
const INDUSTRY_FIELD_ID = 'industry-field-id';
const ACCOUNT_OWNER_FIELD_ID = 'account-owner-field-id';

const companyFields = [
  buildField({
    id: NAME_FIELD_ID,
    name: 'name',
    type: FieldMetadataType.TEXT,
  }),
  buildField({
    id: ANNUAL_REVENUE_FIELD_ID,
    name: 'annualRevenue',
    type: FieldMetadataType.CURRENCY,
  }),
  buildField({
    id: INDUSTRY_FIELD_ID,
    name: 'industry',
    type: FieldMetadataType.TEXT,
  }),
  buildField({
    id: ACCOUNT_OWNER_FIELD_ID,
    name: 'accountOwner',
    type: FieldMetadataType.RELATION,
    relationTargetObjectMetadataId: WORKSPACE_MEMBER_OBJECT_ID,
    settings: { relationType: RelationType.MANY_TO_ONE },
  }),
];

const peopleField = buildField({
  id: 'people-field-id',
  name: 'people',
  type: FieldMetadataType.RELATION,
  relationTargetObjectMetadataId: PERSON_OBJECT_ID,
  settings: { relationType: RelationType.ONE_TO_MANY },
});
const personCompanyField = buildField({
  id: 'person-company-field-id',
  name: 'company',
  type: FieldMetadataType.RELATION,
  objectMetadataId: PERSON_OBJECT_ID,
  relationTargetObjectMetadataId: COMPANY_OBJECT_ID,
  settings: { relationType: RelationType.MANY_TO_ONE },
});
const personJobTitleField = buildField({
  id: 'person-job-title-field-id',
  name: 'jobTitle',
  type: FieldMetadataType.TEXT,
  objectMetadataId: PERSON_OBJECT_ID,
});
const personNameField = buildField({
  id: 'person-name-field-id',
  name: 'name',
  type: FieldMetadataType.TEXT,
  objectMetadataId: PERSON_OBJECT_ID,
});
const memberNameField = buildField({
  id: 'member-name-field-id',
  name: 'name',
  type: FieldMetadataType.TEXT,
  objectMetadataId: WORKSPACE_MEMBER_OBJECT_ID,
});

const companyObjectMetadata = {
  id: COMPANY_OBJECT_ID,
  universalIdentifier: 'company-universal-identifier',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: NAME_FIELD_ID,
  fieldIds: [
    NAME_FIELD_ID,
    ANNUAL_REVENUE_FIELD_ID,
    INDUSTRY_FIELD_ID,
    ACCOUNT_OWNER_FIELD_ID,
    peopleField.id,
  ],
} as unknown as FlatObjectMetadata;

const personObjectMetadata = {
  id: PERSON_OBJECT_ID,
  universalIdentifier: 'person-universal-identifier',
  nameSingular: 'person',
  labelIdentifierFieldMetadataId: personNameField.id,
  fieldIds: [personCompanyField.id, personJobTitleField.id, personNameField.id],
} as unknown as FlatObjectMetadata;

const workspaceMemberObjectMetadata = {
  id: WORKSPACE_MEMBER_OBJECT_ID,
  universalIdentifier: 'workspaceMember-universal-identifier',
  nameSingular: 'workspaceMember',
  labelIdentifierFieldMetadataId: memberNameField.id,
  fieldIds: [memberNameField.id],
} as unknown as FlatObjectMetadata;

const flatObjectMetadataMaps = buildFlatEntityMaps([
  companyObjectMetadata,
  personObjectMetadata,
  workspaceMemberObjectMetadata,
]) as unknown as FlatEntityMaps<FlatObjectMetadata>;
const flatFieldMetadataMaps = buildFlatEntityMaps([
  ...companyFields,
  peopleField,
  personCompanyField,
  personJobTitleField,
  personNameField,
  memberNameField,
]);

const buildSelection = (): CommonSelection => ({
  columns: { name: true, annualRevenue: true, industry: true },
  aggregates: {},
  relations: {
    people: {
      fieldName: 'people',
      selection: {
        columns: { jobTitle: true },
        aggregates: {},
        relations: {},
      },
    },
  },
});

const buildCompanyRecord = ({
  creatorWorkspaceMemberId,
  ownerWorkspaceMemberId,
  people,
}: {
  creatorWorkspaceMemberId: string | null | undefined;
  ownerWorkspaceMemberId?: string;
  people?: ObjectRecord[];
}): ObjectRecord => ({
  id: COMPANY_RECORD_ID,
  name: 'Acme',
  annualRevenue: { amountMicros: 300000000, currencyCode: 'USD' },
  industry: 'Software',
  createdByWorkspaceMemberId: creatorWorkspaceMemberId,
  ...(ownerWorkspaceMemberId ? { accountOwnerId: ownerWorkspaceMemberId } : {}),
  ...(people ? { people } : {}),
});

const ANNUAL_REVENUE_VALUE = {
  amountMicros: 300000000,
  currencyCode: 'USD',
};

// Passing NO_CALLER mimics a non member auth context, which a defaulted parameter would replace
const NO_CALLER = Symbol('no caller');

const mask = async ({
  records,
  ownerRestrictedFieldMetadataIds = [],
  ownerAndSupporterRestrictedFieldMetadataIds = [],
  supportedRecordKeys = [],
  currentWorkspaceMemberId = CURRENT_MEMBER_ID,
}: {
  records: ObjectRecord[];
  ownerRestrictedFieldMetadataIds?: string[];
  ownerAndSupporterRestrictedFieldMetadataIds?: string[];
  supportedRecordKeys?: string[];
  currentWorkspaceMemberId?: string | typeof NO_CALLER;
}) =>
  maskRestrictedFields({
    records,
    flatObjectMetadata: companyObjectMetadata,
    selection: buildSelection(),
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerRestrictedFieldMetadataIds: new Set(ownerRestrictedFieldMetadataIds),
    ownerAndSupporterRestrictedFieldMetadataIds: new Set(
      ownerAndSupporterRestrictedFieldMetadataIds,
    ),
    ownerFieldMetadataIdByObjectMetadataId: {},
    findSupportedRecordKeys: async () => new Set(supportedRecordKeys),
    currentWorkspaceMemberId:
      currentWorkspaceMemberId === NO_CALLER
        ? undefined
        : (currentWorkspaceMemberId ?? CURRENT_MEMBER_ID),
  });

describe('maskRestrictedFields', () => {
  describe('owner restricted fields', () => {
    it('should keep the value for the record owner', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: CURRENT_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toEqual(ANNUAL_REVENUE_VALUE);
    });

    it('should keep the value for the record creator when nobody owns the record', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toEqual(ANNUAL_REVENUE_VALUE);
    });

    it('should hide the value from the creator once another member owns the record', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toBeNull();
      expect(record.industry).toBe('Software');
    });

    it('should hide the value when the owner is unknown', async () => {
      const record = buildCompanyRecord({ creatorWorkspaceMemberId: null });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toBeNull();
    });

    it('should hide the value when the caller is not a workspace member', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
        ownerWorkspaceMemberId: CURRENT_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
        currentWorkspaceMemberId: NO_CALLER,
      });

      expect(record.annualRevenue).toBeNull();
    });

    it('should keep the id and the label identifier untouched', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [NAME_FIELD_ID],
      });

      expect(record.id).toBe(COMPANY_RECORD_ID);
      expect(record.name).toBe('Acme');
    });

    it('should hide the values of the records of a one-to-many relation', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
        people: [
          {
            id: PERSON_RECORD_ID,
            jobTitle: 'Engineer',
            createdByWorkspaceMemberId: OTHER_MEMBER_ID,
          },
        ],
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [personJobTitleField.id],
      });

      expect((record.people as ObjectRecord[])[0].jobTitle).toBeNull();
    });

    it('should not traverse a restricted relation', async () => {
      const person = {
        id: PERSON_RECORD_ID,
        jobTitle: 'Engineer',
        createdByWorkspaceMemberId: OTHER_MEMBER_ID,
      };
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        people: [person],
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [peopleField.id],
      });

      expect(record.people).toBeNull();
      expect(person.jobTitle).toBe('Engineer');
    });
  });

  describe('owner and supporter restricted fields', () => {
    it('should keep the value for a supporter who is not the owner', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [INDUSTRY_FIELD_ID],
        ownerAndSupporterRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
        supportedRecordKeys: [`${COMPANY_OBJECT_ID}:${COMPANY_RECORD_ID}`],
      });

      expect(record.annualRevenue).toEqual(ANNUAL_REVENUE_VALUE);
      expect(record.industry).toBeNull();
    });

    it('should keep the value for the owner without a supporter entry', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: CURRENT_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerAndSupporterRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toEqual(ANNUAL_REVENUE_VALUE);
    });

    it('should hide the value from a member who is neither owner nor supporter', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerAndSupporterRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
      });

      expect(record.annualRevenue).toBeNull();
    });

    it('should hide the value from a member whose supporter entry is on another record', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerAndSupporterRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
        supportedRecordKeys: [`${COMPANY_OBJECT_ID}:another-record-id`],
      });

      expect(record.annualRevenue).toBeNull();
    });

    it('should keep the value of a nested record for its supporter', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        people: [
          {
            id: PERSON_RECORD_ID,
            jobTitle: 'Engineer',
            createdByWorkspaceMemberId: OTHER_MEMBER_ID,
          },
        ],
      });

      await mask({
        records: [record],
        ownerAndSupporterRestrictedFieldMetadataIds: [personJobTitleField.id],
        supportedRecordKeys: [`${PERSON_OBJECT_ID}:${PERSON_RECORD_ID}`],
      });

      expect((record.people as ObjectRecord[])[0].jobTitle).toBe('Engineer');
    });

    it('should stay strict when a field is restricted by both options', async () => {
      const record = buildCompanyRecord({
        creatorWorkspaceMemberId: OTHER_MEMBER_ID,
        ownerWorkspaceMemberId: OTHER_MEMBER_ID,
      });

      await mask({
        records: [record],
        ownerRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
        ownerAndSupporterRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
        supportedRecordKeys: [`${COMPANY_OBJECT_ID}:${COMPANY_RECORD_ID}`],
      });

      expect(record.annualRevenue).toBeNull();
    });
  });
});

import {
  FieldMetadataType,
  type ObjectRecord,
  RelationType,
} from 'twenty-shared/types';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { maskCreatorRestrictedFields } from 'src/engine/api/common/common-record-read-custom-permissions/utils/mask-creator-restricted-fields.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

const CURRENT_MEMBER_ID = 'current-member-id';
const OTHER_MEMBER_ID = 'other-member-id';

const COMPANY_OBJECT_ID = 'company-object-id';
const PERSON_OBJECT_ID = 'person-object-id';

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
    settings: null,
    relationTargetObjectMetadataId: null,
    ...overrides,
  }) as unknown as OrmFlatFieldMetadata;

const NAME_FIELD_ID = 'name-field-id';
const ANNUAL_REVENUE_FIELD_ID = 'annual-revenue-field-id';
const INDUSTRY_FIELD_ID = 'industry-field-id';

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

const companyObjectMetadata = {
  id: COMPANY_OBJECT_ID,
  universalIdentifier: 'company-universal-identifier',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: NAME_FIELD_ID,
  fieldIds: [
    NAME_FIELD_ID,
    ANNUAL_REVENUE_FIELD_ID,
    INDUSTRY_FIELD_ID,
    peopleField.id,
  ],
} as unknown as FlatObjectMetadata;

const personObjectMetadata = {
  id: PERSON_OBJECT_ID,
  universalIdentifier: 'person-universal-identifier',
  nameSingular: 'person',
  labelIdentifierFieldMetadataId: personNameField.id,
  fieldIds: [
    personCompanyField.id,
    personJobTitleField.id,
    personNameField.id,
  ],
} as unknown as FlatObjectMetadata;

const flatObjectMetadataMaps = buildFlatEntityMaps([
  companyObjectMetadata,
  personObjectMetadata,
]) as unknown as FlatEntityMaps<FlatObjectMetadata>;
const flatFieldMetadataMaps = buildFlatEntityMaps([
  ...companyFields,
  peopleField,
  personCompanyField,
  personJobTitleField,
  personNameField,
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
  people,
}: {
  creatorWorkspaceMemberId: string | null | undefined;
  people?: ObjectRecord[];
}): ObjectRecord => ({
  id: 'company-record-id',
  name: 'Acme',
  annualRevenue: { amountMicros: 300000000, currencyCode: 'USD' },
  industry: 'Software',
  createdByWorkspaceMemberId: creatorWorkspaceMemberId,
  ...(people ? { people } : {}),
});

const mask = ({
  records,
  creatorRestrictedFieldMetadataIds,
  currentWorkspaceMemberId = CURRENT_MEMBER_ID,
}: {
  records: ObjectRecord[];
  creatorRestrictedFieldMetadataIds: string[];
  currentWorkspaceMemberId?: string;
}) =>
  maskCreatorRestrictedFields({
    records,
    flatObjectMetadata: companyObjectMetadata,
    selection: buildSelection(),
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    creatorRestrictedFieldMetadataIds: new Set(
      creatorRestrictedFieldMetadataIds,
    ),
    currentWorkspaceMemberId,
  });

describe('maskCreatorRestrictedFields', () => {
  it('should keep the value for the record creator', () => {
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
    });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
    });

    expect(record.annualRevenue).toEqual({
      amountMicros: 300000000,
      currencyCode: 'USD',
    });
  });

  it('should hide the value from a member who did not create the record', () => {
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: OTHER_MEMBER_ID,
    });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
    });

    expect(record.annualRevenue).toBeNull();
    expect(record.industry).toBe('Software');
  });

  it('should hide the value when the creator is unknown', () => {
    const record = buildCompanyRecord({ creatorWorkspaceMemberId: null });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [ANNUAL_REVENUE_FIELD_ID],
    });

    expect(record.annualRevenue).toBeNull();
  });

  it('should hide the value when the caller is not a workspace member', () => {
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
    });

    maskCreatorRestrictedFields({
      records: [record],
      flatObjectMetadata: companyObjectMetadata,
      selection: buildSelection(),
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      creatorRestrictedFieldMetadataIds: new Set([
        ANNUAL_REVENUE_FIELD_ID,
      ]),
      currentWorkspaceMemberId: undefined,
    });

    expect(record.annualRevenue).toBeNull();
  });

  it('should keep the id and the label identifier untouched', () => {
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: OTHER_MEMBER_ID,
    });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [NAME_FIELD_ID],
    });

    expect(record.id).toBe('company-record-id');
    expect(record.name).toBe('Acme');
  });

  it('should hide the values of the records of a one-to-many relation', () => {
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: CURRENT_MEMBER_ID,
      people: [
        {
          id: 'person-record-id',
          jobTitle: 'Engineer',
          createdByWorkspaceMemberId: OTHER_MEMBER_ID,
        },
      ],
    });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [personJobTitleField.id],
    });

    expect((record.people as ObjectRecord[])[0].jobTitle).toBeNull();
  });

  it('should not traverse a restricted relation', () => {
    const person = {
      id: 'person-record-id',
      jobTitle: 'Engineer',
      createdByWorkspaceMemberId: OTHER_MEMBER_ID,
    };
    const record = buildCompanyRecord({
      creatorWorkspaceMemberId: OTHER_MEMBER_ID,
      people: [person],
    });

    mask({
      records: [record],
      creatorRestrictedFieldMetadataIds: [peopleField.id],
    });

    expect(record.people).toBeNull();
    expect(person.jobTitle).toBe('Engineer');
  });
});

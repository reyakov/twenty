import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { findRecordOwnerInheritanceCandidateFields } from '@/record-ownership/utils/findRecordOwnerInheritanceCandidateFields';
import { getRecordAccessGqlFields } from '@/record-ownership/utils/getRecordAccessGqlFields';
import { getRecordOwnerWorkspaceMemberIds } from '@/record-ownership/utils/getRecordOwnerWorkspaceMemberIds';
import { isBusinessRecordObject } from '@/record-ownership/utils/isBusinessRecordObject';
import {
  findRecordOwnerCandidateFields,
  resolveRecordOwnerFieldMetadataItem,
} from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';

const MEMBER_OBJECT_ID = 'member-object-id';
const COMPANY_OBJECT_ID = 'company-object-id';
const RECORD_OWNER_OBJECT_ID = 'record-owner-object-id';
const RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID =
  'record-owner-workspace-member-field-id';

const buildRelationField = (
  id: string,
  name: string,
  targetObjectMetadataId: string,
  overrides: Record<string, unknown> = {},
) =>
  ({
    id,
    name,
    type: FieldMetadataType.RELATION,
    settings: {
      relationType: RelationType.MANY_TO_ONE,
      relationTargetObjectMetadataId: targetObjectMetadataId,
    },
    relation: {
      targetObjectMetadata: { id: targetObjectMetadataId },
      targetFieldMetadata: { id: `${id}-target` },
    },
    ...overrides,
  }) as unknown as EnrichedObjectMetadataItem['fields'][number];

const buildObject = (
  id: string,
  nameSingular: string,
  fields: EnrichedObjectMetadataItem['fields'],
  overrides: Record<string, unknown> = {},
) =>
  ({
    id,
    nameSingular,
    universalIdentifier: `${id}-universal`,
    isSystem: false,
    fields,
    readableFields: fields,
    ...overrides,
  }) as unknown as EnrichedObjectMetadataItem;

const createdByField = {
  id: 'created-by-field-id',
  name: 'createdBy',
  type: FieldMetadataType.ACTOR,
} as unknown as EnrichedObjectMetadataItem['fields'][number];

const workspaceMemberObjectMetadataItem = buildObject(
  MEMBER_OBJECT_ID,
  'workspaceMember',
  [
    {
      id: 'member-id-field-id',
      name: 'id',
      type: FieldMetadataType.UUID,
      isActive: true,
    } as unknown as EnrichedObjectMetadataItem['fields'][number],
  ],
);

const recordOwnerWorkspaceMemberField = buildRelationField(
  RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
  'workspaceMember',
  MEMBER_OBJECT_ID,
  {
    objectMetadataId: RECORD_OWNER_OBJECT_ID,
    isActive: true,
    relation: {
      type: RelationType.MANY_TO_ONE,
      sourceFieldMetadata: {
        id: RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
        name: 'workspaceMember',
      },
      targetObjectMetadata: {
        id: MEMBER_OBJECT_ID,
        nameSingular: 'workspaceMember',
        namePlural: 'workspaceMembers',
      },
      targetFieldMetadata: { id: 'owned-records-field-id' },
    },
  },
);

const recordOwnerTargetCompanyField = buildRelationField(
  'record-owner-target-company-field-id',
  'targetCompany',
  COMPANY_OBJECT_ID,
  {
    objectMetadataId: RECORD_OWNER_OBJECT_ID,
    isActive: true,
  },
);

const recordOwnerObjectMetadataItem = buildObject(
  RECORD_OWNER_OBJECT_ID,
  'recordOwner',
  [recordOwnerWorkspaceMemberField, recordOwnerTargetCompanyField],
  {
    isSystem: true,
    labelIdentifierFieldMetadataId: 'record-owner-id-field-id',
  },
);

const buildOwnerField = (
  id: string,
  name: string,
  targetFieldMetadataId = 'record-owner-target-company-field-id',
) =>
  buildRelationField(id, name, RECORD_OWNER_OBJECT_ID, {
    isActive: true,
    settings: {
      relationType: RelationType.ONE_TO_MANY,
      junctionTargetFieldId: RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
    },
    relation: {
      type: RelationType.ONE_TO_MANY,
      sourceFieldMetadata: { id, name },
      targetObjectMetadata: {
        id: RECORD_OWNER_OBJECT_ID,
        nameSingular: 'recordOwner',
        namePlural: 'recordOwners',
      },
      targetFieldMetadata: { id: targetFieldMetadataId },
    },
  });

const companyAccountOwnerField = buildOwnerField(
  'account-owner-field-id',
  'accountOwner',
);

const companyObjectMetadataItem = buildObject(COMPANY_OBJECT_ID, 'company', [
  createdByField,
  companyAccountOwnerField,
]);

const leadObjectMetadataItem = buildObject('lead-id', 'suggestedLead', [
  buildOwnerField('approver-field-id', 'ownerKhiDuyet'),
  buildOwnerField('creator-field-id', 'accountOwner'),
]);

const noteObjectMetadataItem = buildObject('note-id', 'note', [
  {
    id: 'note-notes-field-id',
    name: 'notes',
    type: FieldMetadataType.RELATION,
    isActive: true,
    relation: {
      targetObjectMetadata: { id: 'note-target-id' },
    },
  } as unknown as EnrichedObjectMetadataItem['fields'][number],
]);

const objectMetadataItems = [
  workspaceMemberObjectMetadataItem,
  recordOwnerObjectMetadataItem,
  companyObjectMetadataItem,
  leadObjectMetadataItem,
  noteObjectMetadataItem,
];

describe('record owner resolution', () => {
  it('should follow the standard object convention', () => {
    expect(
      resolveRecordOwnerFieldMetadataItem({
        objectMetadataItem: companyObjectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId: {},
      })?.name,
    ).toBe('accountOwner');
  });

  it('should follow the stored choice of an object with several owner fields', () => {
    expect(
      resolveRecordOwnerFieldMetadataItem({
        objectMetadataItem: leadObjectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId: {
          'lead-id': 'creator-field-id',
        },
      })?.name,
    ).toBe('accountOwner');
  });

  it('should only accept configured recordOwner junction fields', () => {
    expect(
      findRecordOwnerCandidateFields({
        objectMetadataItem: noteObjectMetadataItem,
        objectMetadataItems,
      }),
    ).toEqual([]);
  });
});

describe('findRecordOwnerInheritanceCandidateFields', () => {
  const opportunityObjectMetadataItem = buildObject(
    'opportunity-object-id',
    'opportunity',
    [
      buildRelationField(
        'company-relation-field-id',
        'company',
        companyObjectMetadataItem.id,
      ),
      {
        id: 'self-relation-field-id',
        name: 'parent',
        type: FieldMetadataType.RELATION,
        settings: { relationType: RelationType.MANY_TO_ONE },
        relation: {
          targetObjectMetadata: { id: 'opportunity-object-id' },
        },
      } as unknown as EnrichedObjectMetadataItem['fields'][number],
    ],
  );
  const inheritanceObjectMetadataItems = [
    ...objectMetadataItems,
    opportunityObjectMetadataItem,
  ];

  it('selects many-to-one relations to business objects with an Account Owner field', () => {
    expect(
      findRecordOwnerInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).map(({ fieldMetadataItem }) => fieldMetadataItem.name),
    ).toEqual(['company']);
  });

  it('excludes relations to objects without an Account Owner field', () => {
    expect(
      findRecordOwnerInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).map(({ targetObjectMetadataItem }) => targetObjectMetadataItem.id),
    ).toEqual([companyObjectMetadataItem.id]);
  });

  it('excludes self relations', () => {
    expect(
      findRecordOwnerInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).some(({ fieldMetadataItem }) => fieldMetadataItem.name === 'parent'),
    ).toBe(false);
  });
});

describe('getRecordOwnerWorkspaceMemberIds', () => {
  const ownerField = companyAccountOwnerField;

  it('should read every owner from loaded junction records', () => {
    expect(
      getRecordOwnerWorkspaceMemberIds({
        record: {
          id: 'record-id',
          accountOwner: [
            { id: 'junction-1', workspaceMember: { id: 'owner-1' } },
            { id: 'junction-2', workspaceMember: { id: 'owner-2' } },
          ],
        },
        ownerField,
      }),
    ).toEqual(['owner-1', 'owner-2']);
  });

  it('should fall back to the creator when nobody owns the record', () => {
    expect(
      getRecordOwnerWorkspaceMemberIds({
        record: {
          id: 'record-id',
          createdBy: { workspaceMemberId: 'creator-id' },
        },
        ownerField,
      }),
    ).toEqual(['creator-id']);
  });

  it('should fall back to the creator when the object has no owner field', () => {
    expect(
      getRecordOwnerWorkspaceMemberIds({
        record: {
          id: 'record-id',
          createdBy: { workspaceMemberId: 'creator-id' },
        },
        ownerField: undefined,
      }),
    ).toEqual(['creator-id']);
  });
});

describe('getRecordAccessGqlFields', () => {
  it('should select the creator and the owner junction relation', () => {
    const gqlFields = getRecordAccessGqlFields({
      objectMetadataItem: companyObjectMetadataItem,
      objectMetadataItems,
      ownerFieldMetadataIdByObjectMetadataId: {},
    });

    expect(gqlFields).toMatchObject({
      createdBy: { workspaceMemberId: true },
    });
    expect(gqlFields.accountOwner).toMatchObject({
      workspaceMember: { id: true },
    });
  });
});

describe('isBusinessRecordObject', () => {
  it('should keep business data only', () => {
    expect(isBusinessRecordObject(companyObjectMetadataItem)).toBe(true);
    expect(
      isBusinessRecordObject(
        buildObject('member-id', 'workspaceMember', [], { isSystem: true }),
      ),
    ).toBe(false);
    expect(
      isBusinessRecordObject(
        buildObject('dashboard-id', 'dashboard', [], {
          universalIdentifier: STANDARD_OBJECTS.dashboard.universalIdentifier,
        }),
      ),
    ).toBe(false);
  });
});

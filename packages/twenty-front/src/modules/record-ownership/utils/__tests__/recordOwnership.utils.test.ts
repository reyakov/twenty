import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { getRecordAccessGqlFields } from '@/record-ownership/utils/getRecordAccessGqlFields';
import { findSupporterInheritanceCandidateFields } from '@/record-ownership/utils/findSupporterInheritanceCandidateFields';
import { getRecordOwnerWorkspaceMemberId } from '@/record-ownership/utils/getRecordOwnerWorkspaceMemberId';
import { isBusinessRecordObject } from '@/record-ownership/utils/isBusinessRecordObject';
import {
  findRecordOwnerCandidateFields,
  resolveRecordOwnerFieldMetadataItem,
} from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';

const MEMBER_OBJECT_ID = 'member-object-id';
const COMPANY_OBJECT_ID = 'company-object-id';

const buildRelationField = (
  id: string,
  name: string,
  targetObjectMetadataId: string,
) =>
  ({
    id,
    name,
    type: FieldMetadataType.RELATION,
    settings: {
      relationType: RelationType.MANY_TO_ONE,
      relationTargetObjectMetadataId: targetObjectMetadataId,
    },
    relation: { targetObjectMetadata: { id: targetObjectMetadataId } },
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
  [],
);

const companyObjectMetadataItem = buildObject(COMPANY_OBJECT_ID, 'company', [
  createdByField,
  buildRelationField(
    'account-owner-field-id',
    'accountOwner',
    MEMBER_OBJECT_ID,
  ),
]);

const leadObjectMetadataItem = buildObject('lead-id', 'suggestedLead', [
  buildRelationField('approver-field-id', 'ownerKhiDuyet', MEMBER_OBJECT_ID),
  buildRelationField('creator-field-id', 'createdByMember', MEMBER_OBJECT_ID),
]);

const noteObjectMetadataItem = buildObject('note-id', 'note', [
  buildRelationField('note-company-field-id', 'company', COMPANY_OBJECT_ID),
]);

const objectMetadataItems = [
  workspaceMemberObjectMetadataItem,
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

  it('should leave the owner unresolved while two member relations compete', () => {
    expect(
      resolveRecordOwnerFieldMetadataItem({
        objectMetadataItem: leadObjectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId: {},
      }),
    ).toBeUndefined();
  });

  it('should follow the stored choice of an object with several member relations', () => {
    expect(
      resolveRecordOwnerFieldMetadataItem({
        objectMetadataItem: leadObjectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId: {
          'lead-id': 'creator-field-id',
        },
      })?.name,
    ).toBe('createdByMember');
  });

  it('should only accept relations to a single workspace member', () => {
    expect(
      findRecordOwnerCandidateFields({
        objectMetadataItem: noteObjectMetadataItem,
        objectMetadataItems,
      }),
    ).toEqual([]);
  });
});

describe('findSupporterInheritanceCandidateFields', () => {
  const companyWithSupporters = buildObject(
    'company-with-supporters-id',
    'company',
    [
      {
        id: 'supporters-field-id',
        name: 'supporters',
        type: FieldMetadataType.RELATION,
      } as unknown as EnrichedObjectMetadataItem['fields'][number],
    ],
  );
  const opportunityObjectMetadataItem = buildObject(
    'opportunity-object-id',
    'opportunity',
    [
      buildRelationField(
        'company-relation-field-id',
        'company',
        companyWithSupporters.id,
      ),
      buildRelationField(
        'workspace-member-relation-field-id',
        'accountOwner',
        MEMBER_OBJECT_ID,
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
    companyWithSupporters,
    workspaceMemberObjectMetadataItem,
    opportunityObjectMetadataItem,
  ];

  it('selects many-to-one relations to business objects with Supporters', () => {
    expect(
      findSupporterInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).map(({ fieldMetadataItem }) => fieldMetadataItem.name),
    ).toEqual(['company']);
  });

  it('excludes relations to objects without Supporters', () => {
    expect(
      findSupporterInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).map(({ targetObjectMetadataItem }) => targetObjectMetadataItem.id),
    ).toEqual([companyWithSupporters.id]);
  });

  it('excludes self relations', () => {
    expect(
      findSupporterInheritanceCandidateFields({
        objectMetadataItem: opportunityObjectMetadataItem,
        objectMetadataItems: inheritanceObjectMetadataItems,
      }).some(({ fieldMetadataItem }) => fieldMetadataItem.name === 'parent'),
    ).toBe(false);
  });
});

describe('getRecordOwnerWorkspaceMemberId', () => {
  const ownerField = companyObjectMetadataItem.fields[1];

  it('should read the owner from the relation column of a listed record', () => {
    expect(
      getRecordOwnerWorkspaceMemberId({
        record: { id: 'record-id', accountOwnerId: 'owner-id' },
        ownerField,
      }),
    ).toBe('owner-id');
  });

  it('should read the owner from the loaded relation of a record page', () => {
    expect(
      getRecordOwnerWorkspaceMemberId({
        record: { id: 'record-id', accountOwner: { id: 'owner-id' } },
        ownerField,
      }),
    ).toBe('owner-id');
  });

  it('should not prefer the creator over a set owner', () => {
    expect(
      getRecordOwnerWorkspaceMemberId({
        record: {
          id: 'record-id',
          accountOwnerId: 'owner-id',
          createdBy: { workspaceMemberId: 'creator-id' },
        },
        ownerField,
      }),
    ).toBe('owner-id');
  });

  it('should fall back to the creator when nobody owns the record', () => {
    expect(
      getRecordOwnerWorkspaceMemberId({
        record: {
          id: 'record-id',
          createdBy: { workspaceMemberId: 'creator-id' },
        },
        ownerField,
      }),
    ).toBe('creator-id');
  });

  it('should fall back to the creator when the object has no owner field', () => {
    expect(
      getRecordOwnerWorkspaceMemberId({
        record: {
          id: 'record-id',
          createdBy: { workspaceMemberId: 'creator-id' },
        },
        ownerField: undefined,
      }),
    ).toBe('creator-id');
  });
});

describe('getRecordAccessGqlFields', () => {
  it('should select the creator and the owner relation column', () => {
    expect(
      getRecordAccessGqlFields({
        objectMetadataItem: companyObjectMetadataItem,
        objectMetadataItems,
        ownerFieldMetadataIdByObjectMetadataId: {},
      }),
    ).toEqual({
      createdBy: { workspaceMemberId: true },
      accountOwnerId: true,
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

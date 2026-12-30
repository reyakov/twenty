import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';

import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type SyncableFlatEntity } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-from.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

const RECORD_OWNER_OBJECT_ID = 'record-owner';
const RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID =
  'record-owner-workspace-member-field';

const buildMaps = <TEntity extends SyncableFlatEntity>(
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

const buildObject = (
  id: string,
  nameSingular: string,
  fieldIds: string[],
  overrides: Record<string, unknown> = {},
): FlatObjectMetadata =>
  ({
    id,
    universalIdentifier: `${id}-universal`,
    nameSingular,
    isCustom: id === 'deal' || id === 'lead' || id === 'noteWithTwo',
    labelIdentifierFieldMetadataId: 'name-field-id',
    fieldIds: ['name-field-id', ...fieldIds],
    ...overrides,
  }) as unknown as FlatObjectMetadata;

type FieldOverrides = {
  objectMetadataId: string;
  type: FieldMetadataType;
  isActive?: boolean;
  relationType?: RelationType;
  relationTargetObjectMetadataId?: string | null;
  relationTargetFieldMetadataId?: string | null;
  junctionTargetFieldId?: string | null;
};

const buildField = (
  id: string,
  name: string,
  overrides: FieldOverrides,
): OrmFlatFieldMetadata =>
  ({
    id,
    universalIdentifier: `${id}-universal`,
    name,
    isActive: true,
    settings: null,
    relationTargetObjectMetadataId: null,
    relationTargetFieldMetadataId: null,
    ...overrides,
    ...(overrides.relationType
      ? {
          settings: {
            relationType: overrides.relationType,
            ...(overrides.junctionTargetFieldId
              ? { junctionTargetFieldId: overrides.junctionTargetFieldId }
              : {}),
          },
        }
      : {}),
  }) as unknown as OrmFlatFieldMetadata;

const ownerField = (
  id: string,
  name: string,
  objectMetadataId: string,
  overrides: Partial<FieldOverrides> = {},
) =>
  buildField(id, name, {
    objectMetadataId,
    type: FieldMetadataType.RELATION,
    relationType: RelationType.ONE_TO_MANY,
    relationTargetObjectMetadataId: RECORD_OWNER_OBJECT_ID,
    relationTargetFieldMetadataId: 'record-owner-target-field',
    junctionTargetFieldId: RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID,
    ...overrides,
  });

const fields: OrmFlatFieldMetadata[] = [
  buildField('name-field-id', 'name', {
    objectMetadataId: 'company',
    type: FieldMetadataType.TEXT,
  }),
  ownerField('company-owner-field', 'accountOwner', 'company'),
  ownerField('person-owner-field', 'accountOwner', 'person'),
  ownerField('opportunity-owner-field', 'owner', 'opportunity'),
  ownerField('task-assignee-field', 'assignee', 'task'),
  ownerField('deal-pic-field', 'pic', 'deal'),
  ownerField('lead-approver-field', 'ownerKhiDuyet', 'lead'),
  ownerField('lead-creator-field', 'createdByMember', 'lead'),
  ownerField('note-inactive-field', 'owner', 'note', { isActive: false }),
  buildField('note-company-field', 'company', {
    objectMetadataId: 'note',
    type: FieldMetadataType.RELATION,
    relationType: RelationType.MANY_TO_ONE,
    relationTargetObjectMetadataId: 'company',
    relationTargetFieldMetadataId: 'company-owner-field',
  }),
  ownerField('note-with-two-first-field', 'first', 'noteWithTwo', {
    junctionTargetFieldId: 'other-target-field',
  }),
  ownerField('note-with-two-second-field', 'second', 'noteWithTwo'),
  buildField('record-owner-workspace-member-field', 'workspaceMember', {
    objectMetadataId: RECORD_OWNER_OBJECT_ID,
    type: FieldMetadataType.RELATION,
    relationType: RelationType.MANY_TO_ONE,
    relationTargetObjectMetadataId: 'member',
    relationTargetFieldMetadataId: 'member-owned-records-field-id',
  }),
  buildField('record-owner-target-field', 'target', {
    objectMetadataId: RECORD_OWNER_OBJECT_ID,
    type: FieldMetadataType.MORPH_RELATION,
    relationType: RelationType.ONE_TO_MANY,
  }),
];

const objects = [
  buildObject(
    RECORD_OWNER_OBJECT_ID,
    'recordOwner',
    [RECORD_OWNER_WORKSPACE_MEMBER_FIELD_ID, 'record-owner-target-field'],
    {
      universalIdentifier: STANDARD_OBJECTS.recordOwner.universalIdentifier,
    },
  ),
  buildObject('member', 'workspaceMember', []),
  buildObject('company', 'company', ['company-owner-field']),
  buildObject('person', 'person', ['person-owner-field']),
  buildObject('opportunity', 'opportunity', ['opportunity-owner-field']),
  buildObject('task', 'task', ['task-assignee-field']),
  buildObject('deal', 'deal', ['deal-pic-field']),
  buildObject('lead', 'suggestedLead', [
    'lead-approver-field',
    'lead-creator-field',
  ]),
  buildObject('note', 'note', ['note-inactive-field', 'note-company-field']),
  buildObject('noteWithTwo', 'noteWithTwo', [
    'note-with-two-first-field',
    'note-with-two-second-field',
  ]),
];

const flatObjectMetadataMaps = buildMaps(objects);
const flatFieldMetadataMaps = buildMaps(fields);

const findObject = (nameSingular: string): FlatObjectMetadata =>
  objects.find((object) => object.nameSingular === nameSingular)!;

const resolveOwnerFieldName = (
  nameSingular: string,
  ownerFieldMetadataIdByObjectMetadataId: Record<string, string> = {},
) =>
  resolveRecordOwnerFieldMetadata({
    flatObjectMetadata: findObject(nameSingular),
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerFieldMetadataIdByObjectMetadataId,
  })?.name;

describe('resolveRecordOwnerFieldMetadata', () => {
  it('should name the owner field of each standard object', () => {
    expect(resolveOwnerFieldName('company')).toBe('accountOwner');
    expect(resolveOwnerFieldName('person')).toBe('accountOwner');
    expect(resolveOwnerFieldName('opportunity')).toBe('owner');
    expect(resolveOwnerFieldName('task')).toBe('assignee');
  });

  it('should take the only owner junction field of an object without a convention', () => {
    expect(resolveOwnerFieldName('deal')).toBe('pic');
  });

  it('should use the stored choice of an object with several owner fields', () => {
    expect(
      resolveOwnerFieldName('suggestedLead', {
        lead: 'lead-approver-field',
      }),
    ).toBe('ownerKhiDuyet');
  });

  it('should ignore a stored choice that is not a usable candidate', () => {
    expect(
      resolveOwnerFieldName('company', { company: 'lead-approver-field' }),
    ).toBe('accountOwner');
  });

  it('should leave the owner unresolved when several owner fields compete', () => {
    expect(resolveOwnerFieldName('suggestedLead')).toBeUndefined();
  });

  it('should leave the owner unresolved when the object has no owner field', () => {
    expect(resolveOwnerFieldName('note')).toBeUndefined();
    expect(
      findRecordOwnerCandidateFieldMetadatas({
        flatObjectMetadata: findObject('note'),
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }),
    ).toEqual([]);
  });

  it('should only accept active recordOwner junction fields pointing at recordOwner.workspaceMember', () => {
    expect(
      findRecordOwnerCandidateFieldMetadatas({
        flatObjectMetadata: findObject('noteWithTwo'),
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }).map(({ name }) => name),
    ).toEqual(['second']);
    expect(
      findRecordOwnerCandidateFieldMetadatas({
        flatObjectMetadata: findObject('company'),
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }).map(({ name }) => name),
    ).toEqual(['accountOwner']);
  });
});

import { FieldMetadataType, RelationType } from 'twenty-shared/types';

import {
  findRecordOwnerCandidateFieldMetadatas,
  resolveRecordOwnerFieldMetadata,
} from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type SyncableFlatEntity } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-from.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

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
): FlatObjectMetadata =>
  ({
    id,
    universalIdentifier: `${id}-universal`,
    nameSingular,
    labelIdentifierFieldMetadataId: 'name-field-id',
    fieldIds: ['name-field-id', ...fieldIds],
  }) as unknown as FlatObjectMetadata;

type FieldOverrides = {
  objectMetadataId: string;
  type: FieldMetadataType;
  isActive?: boolean;
  relationType?: RelationType;
  relationTargetObjectMetadataId?: string | null;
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
    ...overrides,
    ...(overrides.relationType
      ? {
          settings: {
            relationType: overrides.relationType,
            relationTargetObjectMetadataId:
              overrides.relationTargetObjectMetadataId ?? null,
          },
        }
      : {}),
  }) as unknown as OrmFlatFieldMetadata;

const memberRelation = (
  id: string,
  name: string,
  objectMetadataId: string,
  overrides: Partial<FieldOverrides> = {},
) =>
  buildField(id, name, {
    objectMetadataId,
    type: FieldMetadataType.RELATION,
    relationType: RelationType.MANY_TO_ONE,
    relationTargetObjectMetadataId: 'member',
    ...overrides,
  });

const fields: OrmFlatFieldMetadata[] = [
  buildField('name-field-id', 'name', {
    objectMetadataId: 'company',
    type: FieldMetadataType.TEXT,
  }),
  memberRelation('company-owner-field', 'accountOwner', 'company'),
  memberRelation('person-owner-field', 'accountOwner', 'person'),
  memberRelation('opportunity-owner-field', 'owner', 'opportunity'),
  memberRelation('task-assignee-field', 'assignee', 'task'),
  memberRelation('deal-pic-field', 'pic', 'deal'),
  memberRelation('lead-approver-field', 'ownerKhiDuyet', 'lead'),
  memberRelation('lead-creator-field', 'createdByMember', 'lead'),
  memberRelation('note-inactive-field', 'owner', 'note', { isActive: false }),
  memberRelation('note-company-field', 'company', 'note', {
    relationTargetObjectMetadataId: 'company',
  }),
  memberRelation('note-with-two-first-field', 'first', 'noteWithTwo'),
  memberRelation('note-with-two-second-field', 'second', 'noteWithTwo', {
    relationType: RelationType.ONE_TO_MANY,
  }),
];

const objects = [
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

  it('should take the only member relation of an object without a convention', () => {
    expect(resolveOwnerFieldName('deal')).toBe('pic');
  });

  it('should use the stored choice of an object with several member relations', () => {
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

  it('should leave the owner unresolved when several member relations compete', () => {
    expect(resolveOwnerFieldName('suggestedLead')).toBeUndefined();
  });

  it('should leave the owner unresolved when the object has no member relation', () => {
    expect(resolveOwnerFieldName('note')).toBeUndefined();
    expect(
      findRecordOwnerCandidateFieldMetadatas({
        flatObjectMetadata: findObject('note'),
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }),
    ).toEqual([]);
  });

  it('should only accept active relations to a single workspace member', () => {
    expect(
      findRecordOwnerCandidateFieldMetadatas({
        flatObjectMetadata: findObject('noteWithTwo'),
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }).map(({ name }) => name),
    ).toEqual(['first']);
  });
});

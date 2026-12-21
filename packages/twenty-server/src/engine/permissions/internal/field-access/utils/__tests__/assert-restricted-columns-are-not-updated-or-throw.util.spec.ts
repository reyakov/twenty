import {
  FieldMetadataType,
  type ObjectRecord,
  RelationType,
} from 'twenty-shared/types';

import { assertRestrictedColumnsAreNotUpdatedOrThrow } from 'src/engine/permissions/internal/field-access/utils/assert-restricted-columns-are-not-updated-or-throw.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { getFlatFieldMetadataMock } from 'src/engine/metadata-modules/flat-field-metadata/__mocks__/get-flat-field-metadata.mock';
import { type FlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/flat-field-metadata.type';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';

const OWNER_ID = 'owner-id';
const SUPPORTER_ID = 'supporter-id';
const OTHER_ID = 'other-id';
const RECORD_ID = 'record-id';

const OWN_FIELD_ID = 'own-field-id';
const SHARED_FIELD_ID = 'shared-field-id';

const buildField = (
  id: string,
  name: string,
  type: FieldMetadataType,
  settings?: Record<string, unknown>,
): FlatFieldMetadata =>
  getFlatFieldMetadataMock({
    id,
    name,
    type,
    universalIdentifier: id,
    objectMetadataId: 'object-id',
    settings: (settings ?? null) as FlatFieldMetadata['settings'],
  });

const fields = [
  buildField('name-field-id', 'name', FieldMetadataType.TEXT),
  getFlatFieldMetadataMock({
    id: 'owner-field-id',
    name: 'accountOwner',
    type: FieldMetadataType.RELATION,
    universalIdentifier: 'owner-field-id',
    objectMetadataId: 'object-id',
    settings: {
      relationType: RelationType.MANY_TO_ONE,
      relationTargetObjectMetadataId: 'member-object-id',
    } as unknown as FlatFieldMetadata['settings'],
    relationTargetObjectMetadataId: 'member-object-id',
  }),
  buildField(OWN_FIELD_ID, 'annualRevenue', FieldMetadataType.NUMBER),
  buildField(SHARED_FIELD_ID, 'industry', FieldMetadataType.TEXT),
];

const flatObjectMetadata = {
  id: 'object-id',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: 'name-field-id',
  fieldIds: fields.map(({ id }) => id),
} as unknown as FlatObjectMetadata;

const workspaceMemberObjectMetadata = {
  id: 'member-object-id',
  nameSingular: 'workspaceMember',
  labelIdentifierFieldMetadataId: 'member-name-field-id',
  fieldIds: ['member-name-field-id'],
} as unknown as FlatObjectMetadata;

const flatObjectMetadataMaps = {
  byUniversalIdentifier: {
    'object-universal': flatObjectMetadata,
    'member-object-universal': workspaceMemberObjectMetadata,
  },
  universalIdentifierById: {
    'object-id': 'object-universal',
    'member-object-id': 'member-object-universal',
  },
  universalIdentifiersByApplicationId: {},
} as unknown as FlatEntityMaps<FlatObjectMetadata>;

const flatFieldMetadataMaps = {
  byUniversalIdentifier: Object.fromEntries(
    fields.map((field) => [field.universalIdentifier, field]),
  ),
  universalIdentifierById: Object.fromEntries(
    fields.map((field) => [field.id, field.universalIdentifier]),
  ),
  universalIdentifiersByApplicationId: {},
} as unknown as FlatEntityMaps<FlatFieldMetadata>;

const buildUpdates = (setColumns: Record<string, unknown>) => [
  {
    rawRecordBefore: { id: RECORD_ID } as ObjectRecord,
    setColumns,
  },
];

// The formatted record is what the owner lookup reads, as after a query
const formatRecords = (rawRecords: ObjectRecord[]): ObjectRecord[] =>
  rawRecords.map((rawRecord) => ({
    ...rawRecord,
    id: RECORD_ID,
    createdByWorkspaceMemberId: 'creator-id',
    accountOwnerId: OWNER_ID,
  }));

const assertUpdate = ({
  currentWorkspaceMemberId,
  isSupporter,
  setColumns,
}: {
  currentWorkspaceMemberId: string;
  isSupporter: boolean;
  setColumns: Record<string, unknown>;
}) =>
  assertRestrictedColumnsAreNotUpdatedOrThrow({
    updates: buildUpdates(setColumns),
    flatObjectMetadata,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
    ownerRestrictedFieldMetadataIds: new Set([OWN_FIELD_ID]),
    ownerAndSupporterRestrictedFieldMetadataIds: new Set([SHARED_FIELD_ID]),
    ownerFieldMetadataIdByObjectMetadataId: {},
    supportedRecordKeys: new Set(isSupporter ? [`object-id:${RECORD_ID}`] : []),
    formatRecords,
    currentWorkspaceMemberId,
  });

describe('assertRestrictedColumnsAreNotUpdatedOrThrow', () => {
  it('should let the owner update an own restricted column', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OWNER_ID,
        isSupporter: false,
        setColumns: { annualRevenue: 100 },
      }),
    ).not.toThrow();
  });

  it('should allow an unchanged restricted column in the update payload', () => {
    expect(() =>
      assertRestrictedColumnsAreNotUpdatedOrThrow({
        updates: [
          {
            rawRecordBefore: {
              id: RECORD_ID,
              annualRevenue: 100,
            } as ObjectRecord,
            setColumns: { annualRevenue: 100 },
          },
        ],
        flatObjectMetadata,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
        ownerRestrictedFieldMetadataIds: new Set([OWN_FIELD_ID]),
        ownerAndSupporterRestrictedFieldMetadataIds: new Set([SHARED_FIELD_ID]),
        ownerFieldMetadataIdByObjectMetadataId: {},
        supportedRecordKeys: new Set(),
        formatRecords,
        currentWorkspaceMemberId: OTHER_ID,
      }),
    ).not.toThrow();
  });

  it('should reject an update of an own restricted column by another member', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        isSupporter: false,
        setColumns: { annualRevenue: 100 },
      }),
    ).toThrow('owned by another user');
  });

  it('should reject it even for a supporter', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: SUPPORTER_ID,
        isSupporter: true,
        setColumns: { annualRevenue: 100 },
      }),
    ).toThrow('owned by another user');
  });

  it('should let a supporter update an owner and supporter restricted column', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: SUPPORTER_ID,
        isSupporter: true,
        setColumns: { industry: 'Software' },
      }),
    ).not.toThrow();
  });

  it('should reject an update of an owner and supporter restricted column by neither', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        isSupporter: false,
        setColumns: { industry: 'Software' },
      }),
    ).toThrow('neither owner nor supporter');
  });

  it('should let anyone update an unrestricted column', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        isSupporter: false,
        setColumns: { name: 'Acme' },
      }),
    ).not.toThrow();
  });

  it('should stay strict for a column restricted by both options', () => {
    expect(() =>
      assertRestrictedColumnsAreNotUpdatedOrThrow({
        updates: buildUpdates({ annualRevenue: 100 }),
        flatObjectMetadata,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
        ownerRestrictedFieldMetadataIds: new Set([OWN_FIELD_ID]),
        ownerAndSupporterRestrictedFieldMetadataIds: new Set([OWN_FIELD_ID]),
        ownerFieldMetadataIdByObjectMetadataId: {},
        supportedRecordKeys: new Set([`object-id:${RECORD_ID}`]),
        formatRecords,
        currentWorkspaceMemberId: SUPPORTER_ID,
      }),
    ).toThrow('owned by another user');
  });
});

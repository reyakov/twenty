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
const OTHER_ID = 'other-id';
const RECORD_ID = 'record-id';

const OWN_FIELD_ID = 'own-field-id';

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
      relationType: RelationType.ONE_TO_MANY,
    } as unknown as FlatFieldMetadata['settings'],
    relationTargetObjectMetadataId: 'record-owner-object-id',
  }),
  buildField(OWN_FIELD_ID, 'annualRevenue', FieldMetadataType.NUMBER),
];

const flatObjectMetadata = {
  id: 'object-id',
  nameSingular: 'company',
  labelIdentifierFieldMetadataId: 'name-field-id',
  fieldIds: fields.map(({ id }) => id),
} as unknown as FlatObjectMetadata;

const flatFieldMetadataMaps = {
  byUniversalIdentifier: Object.fromEntries(
    fields.map((field) => [field.universalIdentifier, field]),
  ),
  universalIdentifierById: Object.fromEntries(
    fields.map((field) => [field.id, field.universalIdentifier]),
  ),
  universalIdentifiersByApplicationId: {},
} as unknown as FlatEntityMaps<FlatFieldMetadata>;

const formatRecords = (rawRecords: ObjectRecord[]): ObjectRecord[] =>
  rawRecords.map((rawRecord) => ({
    ...rawRecord,
    id: RECORD_ID,
    createdByWorkspaceMemberId: OTHER_ID,
  }));

const assertUpdate = ({
  currentWorkspaceMemberId,
  ownerWorkspaceMemberIds = [OWNER_ID],
  setColumns,
  rawRecordBefore,
}: {
  currentWorkspaceMemberId: string | undefined;
  ownerWorkspaceMemberIds?: string[];
  setColumns: Record<string, unknown>;
  rawRecordBefore?: ObjectRecord;
}) =>
  assertRestrictedColumnsAreNotUpdatedOrThrow({
    updates: [
      {
        rawRecordBefore: (rawRecordBefore ?? { id: RECORD_ID }) as ObjectRecord,
        setColumns,
      },
    ],
    flatObjectMetadata,
    flatFieldMetadataMaps,
    ownerRestrictedFieldMetadataIds: new Set([OWN_FIELD_ID]),
    ownerWorkspaceMemberIdsByRecordId: new Map([
      [RECORD_ID, new Set(ownerWorkspaceMemberIds)],
    ]),
    formatRecords,
    currentWorkspaceMemberId,
  });

describe('assertRestrictedColumnsAreNotUpdatedOrThrow', () => {
  it('should let the owner update a restricted column', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OWNER_ID,
        setColumns: { annualRevenue: 100 },
      }),
    ).not.toThrow();
  });

  it('should allow an unchanged restricted column in the update payload', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        setColumns: { annualRevenue: 100 },
        rawRecordBefore: { id: RECORD_ID, annualRevenue: 100 },
      }),
    ).not.toThrow();
  });

  it('should reject an update of a restricted column by another member', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        setColumns: { annualRevenue: 100 },
      }),
    ).toThrow('owned by another user');
  });

  it('should reject an update from a non member caller', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: undefined,
        setColumns: { annualRevenue: 100 },
      }),
    ).toThrow('owned by another user');
  });

  it('should let anyone update an unrestricted column', () => {
    expect(() =>
      assertUpdate({
        currentWorkspaceMemberId: OTHER_ID,
        setColumns: { name: 'Acme' },
      }),
    ).not.toThrow();
  });
});

import { FieldMetadataType } from 'twenty-shared/types';

import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import {
  findInheritedSupportedRecordIds,
  getRelationJoinColumnName,
  isUsableSupporterInheritanceRelationField,
  type SupporterInheritanceFieldLike,
} from 'src/engine/core-modules/record-ownership/utils/supporter-inheritance.util';

const TARGET_OBJECT_METADATA_ID = 'target-object-metadata-id';
const SOURCE_OBJECT_METADATA_ID = 'source-object-metadata-id';

const buildField = (
  overrides: Partial<SupporterInheritanceFieldLike> = {},
): SupporterInheritanceFieldLike =>
  ({
    id: 'relation-field-id',
    objectMetadataId: TARGET_OBJECT_METADATA_ID,
    type: FieldMetadataType.RELATION,
    name: 'company',
    isActive: true,
    relationTargetObjectMetadataId: SOURCE_OBJECT_METADATA_ID,
    settings: {
      relationType: RelationType.MANY_TO_ONE,
    },
    ...overrides,
  }) as SupporterInheritanceFieldLike;

describe('supporter inheritance utilities', () => {
  describe('isUsableSupporterInheritanceRelationField', () => {
    it('accepts an active many-to-one relation on the target object', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField(),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(true);
    });

    it('rejects a relation from another object', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField({
            objectMetadataId: 'another-object-metadata-id',
          }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects an inactive relation', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField({ isActive: false }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a one-to-many relation', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField({
            settings: { relationType: RelationType.ONE_TO_MANY } as never,
          }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a non-relation field', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField({ type: FieldMetadataType.TEXT }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a relation without a target object', () => {
      expect(
        isUsableSupporterInheritanceRelationField({
          fieldMetadata: buildField({
            relationTargetObjectMetadataId: null,
          }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });
  });

  describe('getRelationJoinColumnName', () => {
    it('uses the stored join column name when present', () => {
      expect(
        getRelationJoinColumnName(
          buildField({
            settings: {
              relationType: RelationType.MANY_TO_ONE,
              joinColumnName: 'customCompanyId',
            } as never,
          }),
        ),
      ).toBe('customCompanyId');
    });

    it('derives the join column name from the field name', () => {
      expect(getRelationJoinColumnName(buildField())).toBe('companyId');
    });
  });

  describe('findInheritedSupportedRecordIds', () => {
    it('inherits supporter status when source and target owners match', () => {
      expect(
        findInheritedSupportedRecordIds({
          targetRows: [
            {
              recordId: 'opportunity-1',
              sourceRecordId: 'company-1',
              ownerId: 'manager-1',
            },
          ],
          sourceOwnerIdByRecordId: new Map([['company-1', 'manager-1']]),
          directlySupportedSourceRecordIds: new Set(['company-1']),
        }),
      ).toEqual(['opportunity-1']);
    });

    it('does not inherit when the target owner differs from the source owner', () => {
      expect(
        findInheritedSupportedRecordIds({
          targetRows: [
            {
              recordId: 'opportunity-1',
              sourceRecordId: 'company-1',
              ownerId: 'other-manager',
            },
          ],
          sourceOwnerIdByRecordId: new Map([['company-1', 'manager-1']]),
          directlySupportedSourceRecordIds: new Set(['company-1']),
        }),
      ).toEqual([]);
    });

    it('does not inherit when the viewer is not a direct supporter of the source', () => {
      expect(
        findInheritedSupportedRecordIds({
          targetRows: [
            {
              recordId: 'opportunity-1',
              sourceRecordId: 'company-1',
              ownerId: 'manager-1',
            },
          ],
          sourceOwnerIdByRecordId: new Map([['company-1', 'manager-1']]),
          directlySupportedSourceRecordIds: new Set(),
        }),
      ).toEqual([]);
    });

    it('does not inherit when one of the owners is missing', () => {
      expect(
        findInheritedSupportedRecordIds({
          targetRows: [
            {
              recordId: 'opportunity-1',
              sourceRecordId: 'company-1',
              ownerId: null,
            },
            {
              recordId: 'opportunity-2',
              sourceRecordId: 'company-2',
              ownerId: 'manager-1',
            },
          ],
          sourceOwnerIdByRecordId: new Map([
            ['company-1', 'manager-1'],
            ['company-2', null],
          ]),
          directlySupportedSourceRecordIds: new Set(['company-1', 'company-2']),
        }),
      ).toEqual([]);
    });

    it('does not inherit when the target has no source relation', () => {
      expect(
        findInheritedSupportedRecordIds({
          targetRows: [
            {
              recordId: 'opportunity-1',
              sourceRecordId: null,
              ownerId: 'manager-1',
            },
          ],
          sourceOwnerIdByRecordId: new Map([['company-1', 'manager-1']]),
          directlySupportedSourceRecordIds: new Set(['company-1']),
        }),
      ).toEqual([]);
    });
  });
});

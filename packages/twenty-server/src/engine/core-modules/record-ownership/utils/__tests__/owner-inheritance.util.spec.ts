import { FieldMetadataType } from 'twenty-shared/types';

import {
  findInheritedOwnerWorkspaceMemberIds,
  getRelationJoinColumnName,
  isUsableOwnerInheritanceRelationField,
  type OwnerInheritanceFieldLike,
} from 'src/engine/core-modules/record-ownership/utils/owner-inheritance.util';
import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';

const TARGET_OBJECT_METADATA_ID = 'target-object-metadata-id';
const SOURCE_OBJECT_METADATA_ID = 'source-object-metadata-id';

const buildField = (
  overrides: Partial<OwnerInheritanceFieldLike> = {},
): OwnerInheritanceFieldLike =>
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
  }) as OwnerInheritanceFieldLike;

describe('owner inheritance utilities', () => {
  describe('isUsableOwnerInheritanceRelationField', () => {
    it('accepts an active many-to-one relation on the target object', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
          fieldMetadata: buildField(),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(true);
    });

    it('rejects a relation from another object', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
          fieldMetadata: buildField({
            objectMetadataId: 'another-object-metadata-id',
          }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects an inactive relation', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
          fieldMetadata: buildField({ isActive: false }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a one-to-many relation', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
          fieldMetadata: buildField({
            settings: { relationType: RelationType.ONE_TO_MANY } as never,
          }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a non-relation field', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
          fieldMetadata: buildField({ type: FieldMetadataType.TEXT }),
          targetObjectMetadataId: TARGET_OBJECT_METADATA_ID,
        }),
      ).toBe(false);
    });

    it('rejects a relation without a target object', () => {
      expect(
        isUsableOwnerInheritanceRelationField({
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

  describe('findInheritedOwnerWorkspaceMemberIds', () => {
    it('inherits every owner of the source record', () => {
      const result = findInheritedOwnerWorkspaceMemberIds({
        targetRows: [{ recordId: 'contact-1', sourceRecordId: 'company-1' }],
        workspaceMemberIdsBySourceRecordId: new Map([
          ['company-1', new Set(['member-1', 'member-2'])],
        ]),
      });

      expect(result.get('contact-1')).toEqual(
        new Set(['member-1', 'member-2']),
      );
    });

    it('does not inherit when the source has no owner', () => {
      const result = findInheritedOwnerWorkspaceMemberIds({
        targetRows: [{ recordId: 'contact-1', sourceRecordId: 'company-1' }],
        workspaceMemberIdsBySourceRecordId: new Map(),
      });

      expect(result.size).toBe(0);
    });

    it('does not inherit when the target has no source relation', () => {
      const result = findInheritedOwnerWorkspaceMemberIds({
        targetRows: [{ recordId: 'contact-1', sourceRecordId: null }],
        workspaceMemberIdsBySourceRecordId: new Map([
          ['company-1', new Set(['member-1'])],
        ]),
      });

      expect(result.size).toBe(0);
    });
  });
});

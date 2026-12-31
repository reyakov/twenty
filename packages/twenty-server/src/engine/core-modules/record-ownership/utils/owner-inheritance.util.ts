import { isNonEmptyString } from '@sniptt/guards';
import { FieldMetadataType } from 'twenty-shared/types';

import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';

export type OwnerInheritanceFieldLike = Pick<
  OrmFlatFieldMetadata,
  | 'id'
  | 'objectMetadataId'
  | 'type'
  | 'name'
  | 'isActive'
  | 'relationTargetObjectMetadataId'
  | 'settings'
>;

export const getRelationJoinColumnName = (
  fieldMetadata: Pick<OrmFlatFieldMetadata, 'name' | 'settings'>,
): string => {
  const joinColumnName =
    fieldMetadata.settings &&
    'joinColumnName' in fieldMetadata.settings &&
    typeof fieldMetadata.settings.joinColumnName === 'string'
      ? fieldMetadata.settings.joinColumnName
      : undefined;

  return isNonEmptyString(joinColumnName)
    ? joinColumnName
    : computeMorphOrRelationFieldJoinColumnName({
        name: fieldMetadata.name,
      });
};

export const isUsableOwnerInheritanceRelationField = ({
  fieldMetadata,
  targetObjectMetadataId,
}: {
  fieldMetadata: OwnerInheritanceFieldLike;
  targetObjectMetadataId: string;
}): boolean => {
  const relationType =
    fieldMetadata.settings && 'relationType' in fieldMetadata.settings
      ? fieldMetadata.settings.relationType
      : undefined;

  return (
    fieldMetadata.objectMetadataId === targetObjectMetadataId &&
    fieldMetadata.isActive === true &&
    (fieldMetadata.type === FieldMetadataType.RELATION ||
      fieldMetadata.type === FieldMetadataType.MORPH_RELATION) &&
    relationType === RelationType.MANY_TO_ONE &&
    isNonEmptyString(fieldMetadata.relationTargetObjectMetadataId)
  );
};

export type OwnerInheritanceTargetRow = {
  recordId: string;
  sourceRecordId: string | null;
};

// Inheritance follows the configured relation for one hop and ignores owner differences
export const findInheritedOwnerWorkspaceMemberIds = ({
  targetRows,
  workspaceMemberIdsBySourceRecordId,
}: {
  targetRows: OwnerInheritanceTargetRow[];
  workspaceMemberIdsBySourceRecordId: ReadonlyMap<string, ReadonlySet<string>>;
}): Map<string, Set<string>> => {
  const workspaceMemberIdsByRecordId = new Map<string, Set<string>>();

  for (const { recordId, sourceRecordId } of targetRows) {
    if (!isNonEmptyString(recordId) || !isNonEmptyString(sourceRecordId)) {
      continue;
    }

    const sourceWorkspaceMemberIds =
      workspaceMemberIdsBySourceRecordId.get(sourceRecordId);

    if (!isNonEmptyString(recordId) || !sourceWorkspaceMemberIds) {
      continue;
    }

    if (sourceWorkspaceMemberIds.size === 0) {
      continue;
    }

    const recordWorkspaceMemberIds =
      workspaceMemberIdsByRecordId.get(recordId) ?? new Set<string>();

    for (const workspaceMemberId of sourceWorkspaceMemberIds) {
      recordWorkspaceMemberIds.add(workspaceMemberId);
    }

    workspaceMemberIdsByRecordId.set(recordId, recordWorkspaceMemberIds);
  }

  return workspaceMemberIdsByRecordId;
};

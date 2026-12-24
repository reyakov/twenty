import { isNonEmptyString } from '@sniptt/guards';
import { FieldMetadataType } from 'twenty-shared/types';

import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';

export type SupporterInheritanceFieldLike = Pick<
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

export const isUsableSupporterInheritanceRelationField = ({
  fieldMetadata,
  targetObjectMetadataId,
}: {
  fieldMetadata: SupporterInheritanceFieldLike;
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

export type SupporterInheritanceTargetRow = {
  recordId: string;
  sourceRecordId: string | null;
  ownerId: string | null;
};

// Owner match keeps inheritance from exposing another owner's record that merely links to the same parent
export const findInheritedSupportedRecordIds = ({
  targetRows,
  sourceOwnerIdByRecordId,
  directlySupportedSourceRecordIds,
}: {
  targetRows: SupporterInheritanceTargetRow[];
  sourceOwnerIdByRecordId: ReadonlyMap<string, string | null>;
  directlySupportedSourceRecordIds: ReadonlySet<string>;
}): string[] => {
  const inheritedRecordIds: string[] = [];

  for (const { recordId, sourceRecordId, ownerId } of targetRows) {
    if (
      !isNonEmptyString(recordId) ||
      !isNonEmptyString(sourceRecordId) ||
      !isNonEmptyString(ownerId) ||
      ownerId !== sourceOwnerIdByRecordId.get(sourceRecordId) ||
      !directlySupportedSourceRecordIds.has(sourceRecordId)
    ) {
      continue;
    }

    inheritedRecordIds.push(recordId);
  }

  return inheritedRecordIds;
};

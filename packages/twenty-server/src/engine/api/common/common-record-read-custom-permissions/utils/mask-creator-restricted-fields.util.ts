import { isNonEmptyString } from '@sniptt/guards';
import { FieldMetadataType, type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { getRelationSelectionEntries } from 'src/engine/api/common/utils/get-relation-selection-entries.util';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { isFlatFieldMetadataOfType } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-flat-field-metadata-of-type.util';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getRecordCreatorWorkspaceMemberId } from 'src/engine/permissions/internal/record-permission-repository/utils/get-record-creator-workspace-member-id.util';

// An unknown creator or a non workspace member auth context is never the record owner, so the values stay hidden
export const maskCreatorRestrictedFields = ({
  records,
  flatObjectMetadata,
  selection,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
  creatorRestrictedFieldMetadataIds,
  currentWorkspaceMemberId,
}: {
  records: ObjectRecord[];
  flatObjectMetadata: FlatObjectMetadata;
  selection: CommonSelection;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
  creatorRestrictedFieldMetadataIds: ReadonlySet<string>;
  currentWorkspaceMemberId: string | undefined;
}): void => {
  if (creatorRestrictedFieldMetadataIds.size === 0 || records.length === 0) {
    return;
  }

  const visitedRecords = new WeakSet<object>();

  const applyToRecords = ({
    objectRecords,
    objectMetadata,
    objectSelection,
  }: {
    objectRecords: ObjectRecord[];
    objectMetadata: FlatObjectMetadata;
    objectSelection: CommonSelection;
  }): void => {
    const relationEntries = getRelationSelectionEntries(objectSelection);
    const objectFields = getFlatFieldsFromFlatObjectMetadata(
      objectMetadata,
      flatFieldMetadataMaps,
    );
    const fieldByName = new Map(
      objectFields.map((fieldMetadata) => [fieldMetadata.name, fieldMetadata]),
    );

    for (const record of objectRecords) {
      if (visitedRecords.has(record)) {
        continue;
      }

      visitedRecords.add(record);

      const isRecordCreator =
        isNonEmptyString(currentWorkspaceMemberId) &&
        getRecordCreatorWorkspaceMemberId(record) === currentWorkspaceMemberId;

      for (const fieldMetadata of objectFields) {
        if (
          !creatorRestrictedFieldMetadataIds.has(fieldMetadata.id) ||
          fieldMetadata.id === objectMetadata.labelIdentifierFieldMetadataId ||
          fieldMetadata.name === 'createdBy'
        ) {
          continue;
        }

        if (!isRecordCreator) {
          record[fieldMetadata.name] = null;

          if (
            isFlatFieldMetadataOfType(
              fieldMetadata,
              FieldMetadataType.RELATION,
            ) ||
            isFlatFieldMetadataOfType(
              fieldMetadata,
              FieldMetadataType.MORPH_RELATION,
            )
          ) {
            record[
              computeMorphOrRelationFieldJoinColumnName({
                name: fieldMetadata.name,
              })
            ] = null;
          }
        }
      }

      for (const { relationSelection } of relationEntries) {
        const fieldMetadata = fieldByName.get(relationSelection.fieldName);

        if (
          !isDefined(fieldMetadata) ||
          creatorRestrictedFieldMetadataIds.has(fieldMetadata.id)
        ) {
          continue;
        }

        const relationValue = record[fieldMetadata.name];

        if (typeof relationValue !== 'object' || relationValue === null) {
          continue;
        }

        const targetObjectMetadata = isDefined(
          fieldMetadata.relationTargetObjectMetadataId,
        )
          ? findFlatEntityByIdInFlatEntityMaps({
              flatEntityId: fieldMetadata.relationTargetObjectMetadataId,
              flatEntityMaps: flatObjectMetadataMaps,
            })
          : undefined;

        if (!isDefined(targetObjectMetadata)) {
          continue;
        }

        applyToRecords({
          objectRecords: (Array.isArray(relationValue)
            ? relationValue
            : [relationValue]) as ObjectRecord[],
          objectMetadata: targetObjectMetadata,
          objectSelection: relationSelection.selection,
        });
      }
    }
  };

  applyToRecords({
    objectRecords: records,
    objectMetadata: flatObjectMetadata,
    objectSelection: selection,
  });
};

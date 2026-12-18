import {
  compositeTypeDefinitions,
  FieldMetadataType,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { getRelationSelectionEntries } from 'src/engine/api/common/utils/get-relation-selection-entries.util';
import { resolveRecordOwnerFieldMetadata } from 'src/engine/core-modules/record-ownership/utils/resolve-record-owner-field-metadata.util';
import { computeCompositeColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-column-name.util';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { buildFieldMapsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-field-metadata/utils/build-field-maps-from-flat-object-metadata.util';
import { isFlatFieldMetadataOfType } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-flat-field-metadata-of-type.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type RestrictedFieldMetadataIds } from 'src/engine/permissions/types/record-read-restrictions.type';

const CREATED_BY_FIELD_NAME = 'createdBy';

// The masker decides per record, so the owner and creator columns are read even when the client did not ask for them
export const addRecordAccessColumnsToSelect = <
  TSelection extends CommonSelection,
>({
  selection,
  flatObjectMetadata,
  recordReadRestrictions,
  ownerFieldMetadataIdByObjectMetadataId,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
}: {
  selection: TSelection;
  flatObjectMetadata: FlatObjectMetadata;
  recordReadRestrictions: RestrictedFieldMetadataIds;
  ownerFieldMetadataIdByObjectMetadataId: Readonly<Record<string, string>>;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
}): TSelection => {
  const columns = { ...selection.columns };
  const accessColumns = { ...(selection.accessColumns ?? {}) };
  const relations = { ...selection.relations };
  const addColumnForAccess = (columnName: string) => {
    if (!columns[columnName]) {
      columns[columnName] = true;
      accessColumns[columnName] = true;
    }
  };
  const hasRestrictedField = flatObjectMetadata.fieldIds.some(
    (fieldMetadataId) =>
      recordReadRestrictions.ownerRestrictedFieldMetadataIds.has(
        fieldMetadataId,
      ) ||
      recordReadRestrictions.ownerAndSupporterRestrictedFieldMetadataIds.has(
        fieldMetadataId,
      ),
  );
  const { fieldIdByName } = buildFieldMapsFromFlatObjectMetadata(
    flatFieldMetadataMaps,
    flatObjectMetadata,
  );

  if (hasRestrictedField) {
    const createdByFieldMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: fieldIdByName[CREATED_BY_FIELD_NAME],
      flatEntityMaps: flatFieldMetadataMaps,
    });

    if (
      isDefined(createdByFieldMetadata) &&
      isFlatFieldMetadataOfType(createdByFieldMetadata, FieldMetadataType.ACTOR)
    ) {
      for (const property of compositeTypeDefinitions.get(
        FieldMetadataType.ACTOR,
      )?.properties ?? []) {
        addColumnForAccess(
          computeCompositeColumnName(CREATED_BY_FIELD_NAME, property),
        );
      }
    }

    const ownerFieldMetadata = resolveRecordOwnerFieldMetadata({
      flatObjectMetadata,
      flatObjectMetadataMaps,
      flatFieldMetadataMaps,
      ownerFieldMetadataIdByObjectMetadataId,
    });

    if (isDefined(ownerFieldMetadata)) {
      const ownerJoinColumnName = computeMorphOrRelationFieldJoinColumnName({
        name: ownerFieldMetadata.name,
      });
      const isOwnerFieldSelected = Object.values(relations).some(
        (relationSelection) =>
          isDefined(relationSelection) &&
          relationSelection.fieldName === ownerFieldMetadata.name,
      );

      if (isOwnerFieldSelected) {
        columns[ownerJoinColumnName] = true;
      } else {
        addColumnForAccess(ownerJoinColumnName);
      }
    }
  }

  for (const { key, relationSelection } of getRelationSelectionEntries(
    selection,
  )) {
    const relationTargetObjectMetadataId = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: fieldIdByName[relationSelection.fieldName],
      flatEntityMaps: flatFieldMetadataMaps,
    })?.relationTargetObjectMetadataId;

    if (!isDefined(relationTargetObjectMetadataId)) {
      continue;
    }

    const targetFlatObjectMetadata = findFlatEntityByIdInFlatEntityMaps({
      flatEntityId: relationTargetObjectMetadataId,
      flatEntityMaps: flatObjectMetadataMaps,
    });

    if (!isDefined(targetFlatObjectMetadata)) {
      continue;
    }

    relations[key] = {
      ...relationSelection,
      selection: addRecordAccessColumnsToSelect({
        selection: relationSelection.selection,
        flatObjectMetadata: targetFlatObjectMetadata,
        recordReadRestrictions,
        ownerFieldMetadataIdByObjectMetadataId,
        flatObjectMetadataMaps,
        flatFieldMetadataMaps,
      }),
    };
  }

  return {
    ...selection,
    columns,
    relations,
    ...(Object.keys(accessColumns).length > 0 ? { accessColumns } : {}),
  };
};

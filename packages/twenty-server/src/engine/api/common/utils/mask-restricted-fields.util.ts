import { isNonEmptyString } from '@sniptt/guards';
import { FieldMetadataType, type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type CommonSelection } from 'src/engine/api/common/types/common-selection.type';
import { getRelationSelectionEntries } from 'src/engine/api/common/utils/get-relation-selection-entries.util';
import { isRecordOwnedByWorkspaceMember } from 'src/engine/core-modules/record-ownership/utils/is-record-owned-by-workspace-member.util';
import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { isFlatFieldMetadataOfType } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-flat-field-metadata-of-type.util';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { type RestrictedFieldMetadataIds } from 'src/engine/permissions/types/record-read-restrictions.type';

// An unknown owner and a non workspace member auth context never own a record, so the values stay hidden
export const maskRestrictedFields = async ({
  records,
  flatObjectMetadata,
  selection,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
  ownerRestrictedFieldMetadataIds,
  findOwnerWorkspaceMemberIdsByRecordId,
  currentWorkspaceMemberId,
}: {
  records: ObjectRecord[];
  flatObjectMetadata: FlatObjectMetadata;
  selection: CommonSelection;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
} & RestrictedFieldMetadataIds & {
    findOwnerWorkspaceMemberIdsByRecordId: (
      objectMetadataId: string,
      recordIds: string[],
    ) => Promise<Map<string, Set<string>>>;
    currentWorkspaceMemberId: string | undefined;
  }): Promise<void> => {
  if (ownerRestrictedFieldMetadataIds.size === 0 || records.length === 0) {
    return;
  }

  const visitedRecords = new WeakSet<object>();

  const applyToRecords = async ({
    objectRecords,
    objectMetadata,
    objectSelection,
  }: {
    objectRecords: ObjectRecord[];
    objectMetadata: FlatObjectMetadata;
    objectSelection: CommonSelection;
  }): Promise<void> => {
    const unvisitedRecords = objectRecords.filter(
      (record) => !visitedRecords.has(record),
    );
    const recordIds = unvisitedRecords
      .map(({ id }) => id)
      .filter(isNonEmptyString);
    const ownerWorkspaceMemberIdsByRecordId =
      recordIds.length > 0 && isNonEmptyString(currentWorkspaceMemberId)
        ? await findOwnerWorkspaceMemberIdsByRecordId(
            objectMetadata.id,
            recordIds,
          )
        : new Map<string, Set<string>>();
    const relationEntries = getRelationSelectionEntries(objectSelection);
    const objectFields = getFlatFieldsFromFlatObjectMetadata(
      objectMetadata,
      flatFieldMetadataMaps,
    );
    const fieldByName = new Map(
      objectFields.map((fieldMetadata) => [fieldMetadata.name, fieldMetadata]),
    );
    const isRestricted = (fieldMetadataId: string) =>
      ownerRestrictedFieldMetadataIds.has(fieldMetadataId);

    for (const record of unvisitedRecords) {
      visitedRecords.add(record);

      const ownerWorkspaceMemberIds =
        (isNonEmptyString(record.id)
          ? ownerWorkspaceMemberIdsByRecordId.get(record.id)
          : undefined) ?? new Set<string>();
      const canReadField = (fieldMetadataId: string) =>
        !isRestricted(fieldMetadataId) ||
        isRecordOwnedByWorkspaceMember({
          ownerWorkspaceMemberIds,
          record,
          workspaceMemberId: currentWorkspaceMemberId,
        });

      for (const fieldMetadata of objectFields) {
        if (
          !isRestricted(fieldMetadata.id) ||
          fieldMetadata.id === objectMetadata.labelIdentifierFieldMetadataId ||
          canReadField(fieldMetadata.id)
        ) {
          continue;
        }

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

      for (const { relationSelection } of relationEntries) {
        const fieldMetadata = fieldByName.get(relationSelection.fieldName);

        // A hidden relation holds no values to walk into
        if (!isDefined(fieldMetadata) || !canReadField(fieldMetadata.id)) {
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

        await applyToRecords({
          objectRecords: (Array.isArray(relationValue)
            ? relationValue
            : [relationValue]) as ObjectRecord[],
          objectMetadata: targetObjectMetadata,
          objectSelection: relationSelection.selection,
        });
      }
    }
  };

  await applyToRecords({
    objectRecords: records,
    objectMetadata: flatObjectMetadata,
    objectSelection: selection,
  });
};

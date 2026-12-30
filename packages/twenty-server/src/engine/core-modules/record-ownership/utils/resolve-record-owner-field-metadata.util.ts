import { isNonEmptyString } from '@sniptt/guards';
import { OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR } from 'twenty-shared/constants';
import { STANDARD_OBJECTS } from 'twenty-shared/metadata';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { findFlatEntityByIdInFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/utils/find-flat-entity-by-id-in-flat-entity-maps.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { isFlatFieldMetadataOfType } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-flat-field-metadata-of-type.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';

type OwnerFieldResolutionMetadata = {
  flatObjectMetadata: FlatObjectMetadata;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
};

const findRecordOwnerObjectMetadata = (
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>,
): FlatObjectMetadata | undefined =>
  flatObjectMetadataMaps.byUniversalIdentifier[
    STANDARD_OBJECTS.recordOwner.universalIdentifier
  ];

const findRecordOwnerWorkspaceMemberField = ({
  recordOwnerObjectMetadata,
  flatFieldMetadataMaps,
}: {
  recordOwnerObjectMetadata: FlatObjectMetadata;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
}): OrmFlatFieldMetadata | undefined =>
  Object.values(flatFieldMetadataMaps.byUniversalIdentifier).find(
    (flatFieldMetadata) =>
      isDefined(flatFieldMetadata) &&
      flatFieldMetadata.objectMetadataId === recordOwnerObjectMetadata.id &&
      flatFieldMetadata.name === 'workspaceMember',
  );

const getJunctionTargetFieldId = (
  flatFieldMetadata: OrmFlatFieldMetadata,
): string | undefined => {
  const settings = flatFieldMetadata.settings;

  if (
    !isDefined(settings) ||
    !('junctionTargetFieldId' in settings) ||
    typeof settings.junctionTargetFieldId !== 'string'
  ) {
    return undefined;
  }

  return settings.junctionTargetFieldId;
};

const isRecordOwnerJunctionField = ({
  flatFieldMetadata,
  recordOwnerObjectMetadataId,
  recordOwnerWorkspaceMemberFieldId,
  flatFieldMetadataMaps,
}: {
  flatFieldMetadata: OrmFlatFieldMetadata;
  recordOwnerObjectMetadataId: string;
  recordOwnerWorkspaceMemberFieldId: string;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
}): boolean => {
  if (
    !isFlatFieldMetadataOfType(flatFieldMetadata, FieldMetadataType.RELATION)
  ) {
    return false;
  }

  if (
    flatFieldMetadata.isActive !== true ||
    flatFieldMetadata.relationTargetObjectMetadataId !==
      recordOwnerObjectMetadataId
  ) {
    return false;
  }

  if (
    !isDefined(flatFieldMetadata.settings) ||
    flatFieldMetadata.settings.relationType !== RelationType.ONE_TO_MANY ||
    getJunctionTargetFieldId(flatFieldMetadata) !==
      recordOwnerWorkspaceMemberFieldId
  ) {
    return false;
  }

  const targetFieldMetadataId = flatFieldMetadata.relationTargetFieldMetadataId;

  return (
    isNonEmptyString(targetFieldMetadataId) &&
    isDefined(
      findFlatEntityByIdInFlatEntityMaps({
        flatEntityId: targetFieldMetadataId,
        flatEntityMaps: flatFieldMetadataMaps,
      }),
    )
  );
};

export const findRecordOwnerCandidateFieldMetadatas = ({
  flatObjectMetadata,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
}: OwnerFieldResolutionMetadata): OrmFlatFieldMetadata[] => {
  const recordOwnerObjectMetadata = findRecordOwnerObjectMetadata(
    flatObjectMetadataMaps,
  );

  if (!isDefined(recordOwnerObjectMetadata)) {
    return [];
  }

  const recordOwnerWorkspaceMemberField = findRecordOwnerWorkspaceMemberField({
    recordOwnerObjectMetadata,
    flatFieldMetadataMaps,
  });

  if (!isDefined(recordOwnerWorkspaceMemberField)) {
    return [];
  }

  return getFlatFieldsFromFlatObjectMetadata(
    flatObjectMetadata,
    flatFieldMetadataMaps,
  ).filter((flatFieldMetadata) =>
    isRecordOwnerJunctionField({
      flatFieldMetadata,
      recordOwnerObjectMetadataId: recordOwnerObjectMetadata.id,
      recordOwnerWorkspaceMemberFieldId: recordOwnerWorkspaceMemberField.id,
      flatFieldMetadataMaps,
    }),
  );
};

// An admin choice wins, then the standard object convention, then accountOwner on custom objects, then the only owner junction field
export const resolveRecordOwnerFieldMetadata = ({
  flatObjectMetadata,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
  ownerFieldMetadataIdByObjectMetadataId = {},
}: OwnerFieldResolutionMetadata & {
  ownerFieldMetadataIdByObjectMetadataId?: Readonly<Record<string, string>>;
}): OrmFlatFieldMetadata | undefined => {
  const candidateFieldMetadatas = findRecordOwnerCandidateFieldMetadatas({
    flatObjectMetadata,
    flatObjectMetadataMaps,
    flatFieldMetadataMaps,
  });

  const customizedOwnerFieldMetadataId =
    ownerFieldMetadataIdByObjectMetadataId[flatObjectMetadata.id];

  if (isNonEmptyString(customizedOwnerFieldMetadataId)) {
    const customizedFieldMetadata = candidateFieldMetadatas.find(
      ({ id }) => id === customizedOwnerFieldMetadataId,
    );

    if (isDefined(customizedFieldMetadata)) {
      return customizedFieldMetadata;
    }
  }

  const standardOwnerFieldName =
    OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR[
      flatObjectMetadata.nameSingular
    ];
  const standardFieldMetadata = candidateFieldMetadatas.find(
    ({ name }) => name === standardOwnerFieldName,
  );

  if (isDefined(standardFieldMetadata)) {
    return standardFieldMetadata;
  }

  if (flatObjectMetadata.isCustom === true) {
    const accountOwnerFieldMetadata = candidateFieldMetadatas.find(
      ({ name }) => name === 'accountOwner',
    );

    if (isDefined(accountOwnerFieldMetadata)) {
      return accountOwnerFieldMetadata;
    }
  }

  return candidateFieldMetadatas.length === 1
    ? candidateFieldMetadatas[0]
    : undefined;
};

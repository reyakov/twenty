import { isNonEmptyString } from '@sniptt/guards';
import { OWNER_FIELD_NAME_BY_STANDARD_OBJECT_NAME_SINGULAR } from 'twenty-shared/constants';
import { FieldMetadataType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { RelationType } from 'src/engine/metadata-modules/field-metadata/interfaces/relation-type.interface';
import { type FlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/types/flat-entity-maps.type';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { isFlatFieldMetadataOfType } from 'src/engine/metadata-modules/flat-field-metadata/utils/is-flat-field-metadata-of-type.util';
import { type FlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/types/flat-object-metadata.type';
import { getFlatFieldsFromFlatObjectMetadata } from 'src/engine/metadata-modules/flat-object-metadata/utils/get-flat-fields-for-flat-object-metadata.util';

const WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR = 'workspaceMember';

type OwnerFieldResolutionMetadata = {
  flatObjectMetadata: FlatObjectMetadata;
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>;
  flatFieldMetadataMaps: FlatEntityMaps<OrmFlatFieldMetadata>;
};

export const findWorkspaceMemberObjectMetadata = (
  flatObjectMetadataMaps: FlatEntityMaps<FlatObjectMetadata>,
): FlatObjectMetadata | undefined =>
  Object.values(flatObjectMetadataMaps.byUniversalIdentifier).find(
    (flatObjectMetadata) =>
      isDefined(flatObjectMetadata) &&
      flatObjectMetadata.nameSingular === WORKSPACE_MEMBER_OBJECT_NAME_SINGULAR,
  );

const isWorkspaceMemberOwnerRelationField = (
  flatFieldMetadata: OrmFlatFieldMetadata,
  workspaceMemberObjectMetadataId: string | undefined,
): boolean =>
  isDefined(workspaceMemberObjectMetadataId) &&
  isFlatFieldMetadataOfType(flatFieldMetadata, FieldMetadataType.RELATION) &&
  flatFieldMetadata.isActive === true &&
  flatFieldMetadata.settings?.relationType === RelationType.MANY_TO_ONE &&
  flatFieldMetadata.relationTargetObjectMetadataId ===
    workspaceMemberObjectMetadataId;

export const findRecordOwnerCandidateFieldMetadatas = ({
  flatObjectMetadata,
  flatObjectMetadataMaps,
  flatFieldMetadataMaps,
}: OwnerFieldResolutionMetadata): OrmFlatFieldMetadata[] => {
  const workspaceMemberObjectMetadataId = findWorkspaceMemberObjectMetadata(
    flatObjectMetadataMaps,
  )?.id;

  return getFlatFieldsFromFlatObjectMetadata(
    flatObjectMetadata,
    flatFieldMetadataMaps,
  ).filter((flatFieldMetadata) =>
    isWorkspaceMemberOwnerRelationField(
      flatFieldMetadata,
      workspaceMemberObjectMetadataId,
    ),
  );
};

// An admin choice wins, then the standard object convention, then the only member relation of the object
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

  return candidateFieldMetadatas.length === 1
    ? candidateFieldMetadatas[0]
    : undefined;
};

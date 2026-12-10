import { type AllMetadataName } from 'twenty-shared/metadata';

import { ALL_UNIVERSAL_FLAT_ENTITY_PROPERTIES_TO_COMPARE_AND_STRINGIFY } from 'src/engine/metadata-modules/flat-entity/constant/all-universal-flat-entity-properties-to-compare-and-stringify.constant';
import { WORKSPACE_UPDATABLE_PROPERTIES_BY_METADATA_NAME } from 'src/engine/metadata-modules/flat-entity/constant/workspace-updatable-properties.constant';
import { type UniversalFlatEntityUpdate } from 'src/engine/workspace-manager/workspace-migration/universal-flat-entity/types/universal-flat-entity-update.type';

export const sanitizeUniversalFlatEntityUpdate = <T extends AllMetadataName>({
  flatEntityUpdate,
  metadataName,
}: {
  flatEntityUpdate: UniversalFlatEntityUpdate<T>;
  metadataName: T;
}): UniversalFlatEntityUpdate<T> => {
  const updatableProperties = [
    ...ALL_UNIVERSAL_FLAT_ENTITY_PROPERTIES_TO_COMPARE_AND_STRINGIFY[
      metadataName
    ].propertiesToCompare,
    ...(WORKSPACE_UPDATABLE_PROPERTIES_BY_METADATA_NAME[metadataName] ?? []),
  ] as (keyof UniversalFlatEntityUpdate<T>)[];

  const initialAccumulator: UniversalFlatEntityUpdate<T> = {};

  return updatableProperties.reduce((accumulator, property) => {
    const updatedValue = flatEntityUpdate[property];

    if (updatedValue === undefined) {
      return accumulator;
    }

    return {
      ...accumulator,
      [property]: updatedValue,
    };
  }, initialAccumulator);
};

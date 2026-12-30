import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

// Objects with several member relations store which one names the owner of a record
export const recordOwnerFieldMetadataIdByObjectMetadataIdState =
  createAtomState<Record<string, string>>({
    key: 'recordOwnerFieldMetadataIdByObjectMetadataIdState',
    defaultValue: {},
  });

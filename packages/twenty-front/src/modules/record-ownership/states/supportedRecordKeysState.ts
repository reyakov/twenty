import { createAtomState } from '@/ui/utilities/state/jotai/utils/createAtomState';

// `${objectMetadataId}:${recordId}` of every record the signed-in member is a supporter of
export const supportedRecordKeysState = createAtomState<Set<string>>({
  key: 'supportedRecordKeysState',
  defaultValue: new Set<string>(),
});

import { type RecordReadRestrictions } from 'src/engine/permissions/types/record-read-restrictions.type';

export const NO_RECORD_READ_RESTRICTIONS: RecordReadRestrictions = {
  unreadableObjectMetadataIds: new Set(),
  unreadableFieldMetadataIds: new Set(),
  ownerRestrictedFieldMetadataIds: new Set(),
  ownerAndSupporterRestrictedFieldMetadataIds: new Set(),
};

export const NO_SUPPORTED_RECORD_KEYS: ReadonlySet<string> = new Set();

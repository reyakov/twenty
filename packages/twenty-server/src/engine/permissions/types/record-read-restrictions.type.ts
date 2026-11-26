export type RecordReadRestrictions = {
  unreadableObjectMetadataIds: ReadonlySet<string>;
  unreadableFieldMetadataIds: ReadonlySet<string>;
  creatorRestrictedFieldMetadataIds: ReadonlySet<string>;
};

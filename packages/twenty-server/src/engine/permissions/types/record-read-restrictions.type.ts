export type RecordReadRestrictions = {
  unreadableObjectMetadataIds: ReadonlySet<string>;
  unreadableFieldMetadataIds: ReadonlySet<string>;
  ownerRestrictedFieldMetadataIds: ReadonlySet<string>;
};

export type RestrictedFieldMetadataIds = Pick<
  RecordReadRestrictions,
  'ownerRestrictedFieldMetadataIds'
>;

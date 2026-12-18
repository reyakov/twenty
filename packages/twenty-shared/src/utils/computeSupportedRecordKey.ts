// Supporters are stored apart from records, so records are told apart with this key
export const computeSupportedRecordKey = ({
  objectMetadataId,
  recordId,
}: {
  objectMetadataId: string;
  recordId: string;
}): string => `${objectMetadataId}:${recordId}`;

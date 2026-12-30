import { type FieldRestrictionsManifest } from 'twenty-shared/application';

// A hidden field cannot be conditionally visible, and system fields stay visible to the role
export const isFieldAvailableForFieldRestriction = ({
  fieldMetadataId,
  fieldUniversalIdentifier,
  isSystem,
  fieldRestrictions,
  labelIdentifierFieldMetadataId,
}: {
  fieldMetadataId: string;
  fieldUniversalIdentifier: string;
  isSystem: boolean;
  fieldRestrictions: FieldRestrictionsManifest | undefined;
  labelIdentifierFieldMetadataId: string | null;
}): boolean =>
  !isSystem &&
  fieldMetadataId !== labelIdentifierFieldMetadataId &&
  !fieldRestrictions?.unreadableFields?.includes(fieldUniversalIdentifier);

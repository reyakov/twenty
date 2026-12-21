import { type FieldPermission } from '~/generated-metadata/graphql';

type FieldRestrictionFieldArgs = {
  fieldPermission: FieldPermission | undefined;
};

// A hidden field cannot be conditionally visible, and system fields stay visible to the role
export const isFieldAvailableForFieldRestriction = ({
  fieldMetadataId,
  isSystem,
  fieldPermission,
  labelIdentifierFieldMetadataId,
}: FieldRestrictionFieldArgs & {
  fieldMetadataId: string;
  isSystem: boolean;
  labelIdentifierFieldMetadataId: string | null;
}): boolean =>
  !isSystem &&
  fieldMetadataId !== labelIdentifierFieldMetadataId &&
  fieldPermission?.canReadFieldValue !== false;

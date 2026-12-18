import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getFieldPermissionWithAllowedChange';
import { type FieldPermission } from '~/generated-metadata/graphql';

type FieldRestrictionFieldArgs = {
  fieldPermission: FieldPermission | undefined;
};

// A hidden field cannot be conditionally visible
export const isFieldAvailableForFieldRestriction = ({
  fieldMetadataId,
  fieldPermission,
  labelIdentifierFieldMetadataId,
}: FieldRestrictionFieldArgs & {
  fieldMetadataId: string;
  labelIdentifierFieldMetadataId: string | null;
}): boolean =>
  fieldMetadataId !== labelIdentifierFieldMetadataId &&
  fieldPermission?.canReadFieldValue !== false;

// A field is held by one option at a time
export const isFieldHeldByOtherFieldRestriction = ({
  fieldPermission,
  restriction,
}: FieldRestrictionFieldArgs & { restriction: FieldRestriction }): boolean =>
  restriction === 'owner'
    ? fieldPermission?.restrictFieldValueToOwnerAndSupporter === true
    : fieldPermission?.restrictFieldValueToOwner === true;

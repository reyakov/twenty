import { type ObjectRecordsPermissions } from 'twenty-shared/types';

type GetFieldPermissionsArgs = {
  objectPermissions: Pick<
    ObjectRecordsPermissions,
    | 'unreadableFields'
    | 'uneditableFields'
    | 'ownerRestrictedFields'
    | 'ownerAndSupporterRestrictedFields'
  >;
  fieldMetadataId: string;
};

export const getFieldPermissions = ({
  objectPermissions,
  fieldMetadataId,
}: GetFieldPermissionsArgs) => ({
  canReadField: !objectPermissions.unreadableFields.includes(fieldMetadataId),
  canUpdateField: !objectPermissions.uneditableFields.includes(fieldMetadataId),
  restrictToOwner:
    objectPermissions.ownerRestrictedFields.includes(fieldMetadataId),
  restrictToOwnerAndSupporter:
    objectPermissions.ownerAndSupporterRestrictedFields.includes(
      fieldMetadataId,
    ),
});

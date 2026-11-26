import { type ObjectRecordsPermissions } from 'twenty-shared/types';

type GetFieldPermissionsArgs = {
  objectPermissions: Pick<
    ObjectRecordsPermissions,
    'unreadableFields' | 'uneditableFields' | 'creatorRestrictedFields'
  >;
  fieldMetadataId: string;
};

export const getFieldPermissions = ({
  objectPermissions,
  fieldMetadataId,
}: GetFieldPermissionsArgs) => ({
  canReadField: !objectPermissions.unreadableFields.includes(fieldMetadataId),
  canUpdateField: !objectPermissions.uneditableFields.includes(fieldMetadataId),
  restrictToCreator:
    objectPermissions.creatorRestrictedFields.includes(fieldMetadataId),
});

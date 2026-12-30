import { type ObjectRecordsPermissions } from 'twenty-shared/types';

export const mergeRestrictedFieldsAcrossRoles = ({
  objectRecordsPermissionsPerRole,
}: {
  objectRecordsPermissionsPerRole: (ObjectRecordsPermissions | undefined)[];
}): Pick<ObjectRecordsPermissions, 'ownerRestrictedFields'> => ({
  ownerRestrictedFields: [
    ...new Set(
      objectRecordsPermissionsPerRole.flatMap(
        (objectRecordsPermissions) =>
          objectRecordsPermissions?.ownerRestrictedFields ?? [],
      ),
    ),
  ],
});

import { type ObjectRecordsPermissions } from 'twenty-shared/types';

export const mergeRestrictedFieldsAcrossRoles = ({
  objectRecordsPermissionsPerRole,
  isStrictestKept,
}: {
  objectRecordsPermissionsPerRole: (ObjectRecordsPermissions | undefined)[];
  // Roles that add up keep the widest option, roles that must all allow keep the narrowest one
  isStrictestKept: boolean;
}): Pick<
  ObjectRecordsPermissions,
  'ownerRestrictedFields' | 'ownerAndSupporterRestrictedFields'
> => {
  const unionFields = (
    inaccessibleFieldsKey:
      | 'ownerRestrictedFields'
      | 'ownerAndSupporterRestrictedFields',
  ): Set<string> =>
    new Set(
      objectRecordsPermissionsPerRole.flatMap(
        (objectRecordsPermissions) =>
          objectRecordsPermissions?.[inaccessibleFieldsKey] ?? [],
      ),
    );

  const ownerRestrictedFields = unionFields('ownerRestrictedFields');
  const ownerAndSupporterRestrictedFields = unionFields(
    'ownerAndSupporterRestrictedFields',
  );

  for (const fieldMetadataId of ownerRestrictedFields) {
    if (!ownerAndSupporterRestrictedFields.has(fieldMetadataId)) {
      continue;
    }

    (isStrictestKept
      ? ownerAndSupporterRestrictedFields
      : ownerRestrictedFields
    ).delete(fieldMetadataId);
  }

  return {
    ownerRestrictedFields: [...ownerRestrictedFields],
    ownerAndSupporterRestrictedFields: [...ownerAndSupporterRestrictedFields],
  };
};

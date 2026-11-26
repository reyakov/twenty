import { type FieldPermission } from '~/generated-metadata/graphql';

// A field the role cannot read cannot be conditionally visible either, so its creator restriction goes with the read
export const getFieldPermissionWithAllowedField = ({
  fieldPermission,
  mode,
  isAllowed,
}: {
  fieldPermission: FieldPermission;
  mode: 'read' | 'update';
  isAllowed: boolean;
}): FieldPermission =>
  mode === 'read'
    ? {
        ...fieldPermission,
        canReadFieldValue: isAllowed ? null : false,
        canUpdateFieldValue: isAllowed
          ? fieldPermission.canUpdateFieldValue
          : false,
        restrictFieldValueToCreator: isAllowed
          ? fieldPermission.restrictFieldValueToCreator
          : null,
      }
    : {
        ...fieldPermission,
        canUpdateFieldValue: isAllowed ? null : false,
      };

export const getFieldPermissionWithCreatorRestriction = ({
  fieldPermission,
  isOwned,
}: {
  fieldPermission: FieldPermission;
  isOwned: boolean;
}): FieldPermission => ({
  ...fieldPermission,
  restrictFieldValueToCreator: isOwned ? true : null,
});

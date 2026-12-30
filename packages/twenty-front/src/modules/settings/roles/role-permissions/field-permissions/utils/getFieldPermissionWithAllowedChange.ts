import { type SettingsRoleFieldsSelectMode } from '@/settings/roles/role-permissions/field-permissions/types/SettingsRoleFieldsSelectMode';
import { type FieldPermission } from '~/generated-metadata/graphql';

// Removing read also removes edit; null means "no restriction" for the server
export const getFieldPermissionWithAllowedChange = ({
  fieldPermission,
  mode,
  isAllowed,
}: {
  fieldPermission: FieldPermission;
  mode: SettingsRoleFieldsSelectMode;
  isAllowed: boolean;
}): FieldPermission => {
  if (mode === 'read') {
    return {
      ...fieldPermission,
      canReadFieldValue: isAllowed ? null : false,
      canUpdateFieldValue: isAllowed
        ? fieldPermission.canUpdateFieldValue
        : false,
      // A field the role cannot read cannot be conditionally visible either
      restrictFieldValueToOwner: isAllowed
        ? fieldPermission.restrictFieldValueToOwner
        : null,
    };
  }

  return {
    ...fieldPermission,
    canUpdateFieldValue: isAllowed ? null : false,
  };
};

export type FieldRestriction = 'owner';

export const FIELD_RESTRICTION_FLAG: Record<
  FieldRestriction,
  'restrictFieldValueToOwner'
> = {
  owner: 'restrictFieldValueToOwner',
};

export const getFieldPermissionWithRestriction = ({
  fieldPermission,
  restriction,
  isRestricted,
}: {
  fieldPermission: FieldPermission;
  restriction: FieldRestriction;
  isRestricted: boolean;
}): FieldPermission => {
  const flag = FIELD_RESTRICTION_FLAG[restriction];

  return {
    ...fieldPermission,
    [flag]: isRestricted ? true : null,
  };
};

export const getFieldPermissionWithRestrictionChoice = ({
  fieldPermission,
  restriction,
}: {
  fieldPermission: FieldPermission;
  restriction: FieldRestriction | null;
}): FieldPermission => {
  if (restriction === null) {
    return {
      ...fieldPermission,
      restrictFieldValueToOwner: null,
    };
  }

  return getFieldPermissionWithRestriction({
    fieldPermission,
    restriction,
    isRestricted: true,
  });
};

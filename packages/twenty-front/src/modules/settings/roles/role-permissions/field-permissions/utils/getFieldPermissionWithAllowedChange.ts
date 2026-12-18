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
      restrictFieldValueToOwnerAndSupporter: isAllowed
        ? fieldPermission.restrictFieldValueToOwnerAndSupporter
        : null,
    };
  }

  return {
    ...fieldPermission,
    canUpdateFieldValue: isAllowed ? null : false,
  };
};

export type FieldRestriction = 'owner' | 'ownerAndSupporter';

export const FIELD_RESTRICTION_FLAG: Record<
  FieldRestriction,
  'restrictFieldValueToOwner' | 'restrictFieldValueToOwnerAndSupporter'
> = {
  owner: 'restrictFieldValueToOwner',
  ownerAndSupporter: 'restrictFieldValueToOwnerAndSupporter',
};

// A field is held by one option at a time: picking it here releases it from the other one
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
  const otherFlag =
    restriction === 'owner'
      ? FIELD_RESTRICTION_FLAG.ownerAndSupporter
      : FIELD_RESTRICTION_FLAG.owner;

  return {
    ...fieldPermission,
    [flag]: isRestricted ? true : null,
    ...(isRestricted ? { [otherFlag]: null } : {}),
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
      restrictFieldValueToOwnerAndSupporter: null,
    };
  }

  return getFieldPermissionWithRestriction({
    fieldPermission,
    restriction,
    isRestricted: true,
  });
};

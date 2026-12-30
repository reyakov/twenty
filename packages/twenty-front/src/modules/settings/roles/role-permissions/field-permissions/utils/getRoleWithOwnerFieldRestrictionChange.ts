import { type FieldRestriction } from '@/settings/roles/role-permissions/field-permissions/types/FieldRestriction';
import { getObjectRecordsPermissions } from '@/settings/roles/role-permissions/object-overrides/utils/getObjectRecordsPermissions';
import { getRoleWithUpdatedObject } from '@/settings/roles/role-permissions/object-overrides/utils/getRoleWithUpdatedObject';
import { getWithFieldRestriction } from '@/settings/roles/role-permissions/field-permissions/utils/getWithFieldRestriction';
import { type RoleManifest } from 'twenty-shared/application';

export const getRoleWithOwnerFieldRestrictionChange = ({
  role,
  objectUniversalIdentifier,
  fieldUniversalIdentifier,
  restriction,
}: {
  role: RoleManifest;
  objectUniversalIdentifier: string;
  fieldUniversalIdentifier: string;
  restriction: FieldRestriction | null;
}): RoleManifest =>
  getRoleWithUpdatedObject({
    role,
    objectUniversalIdentifier,
    getUpdatedObject: (object) => {
      const currentObject = getObjectRecordsPermissions({
        role,
        objectUniversalIdentifier,
      });

      return getWithFieldRestriction({
        fieldRestrictions: object,
        fieldUniversalIdentifier,
        isUnreadable:
          currentObject?.unreadableFields?.includes(fieldUniversalIdentifier) ??
          false,
        isUneditable:
          currentObject?.uneditableFields?.includes(fieldUniversalIdentifier) ??
          false,
        isOwnerRestricted: restriction === 'owner',
      });
    },
  });

import { type FieldPermission } from '~/generated-metadata/graphql';

export const isFieldPermissionRestrictive = ({
  canReadFieldValue,
  canUpdateFieldValue,
  restrictFieldValueToOwner,
  restrictFieldValueToOwnerAndSupporter,
}: Pick<
  FieldPermission,
  | 'canReadFieldValue'
  | 'canUpdateFieldValue'
  | 'restrictFieldValueToOwner'
  | 'restrictFieldValueToOwnerAndSupporter'
>) =>
  canReadFieldValue === false ||
  canUpdateFieldValue === false ||
  restrictFieldValueToOwner === true ||
  restrictFieldValueToOwnerAndSupporter === true;

import { type FieldPermission } from '~/generated-metadata/graphql';

export const isFieldPermissionRestrictive = ({
  canReadFieldValue,
  canUpdateFieldValue,
  restrictFieldValueToOwner,
}: Pick<
  FieldPermission,
  'canReadFieldValue' | 'canUpdateFieldValue' | 'restrictFieldValueToOwner'
>) =>
  canReadFieldValue === false ||
  canUpdateFieldValue === false ||
  restrictFieldValueToOwner === true;

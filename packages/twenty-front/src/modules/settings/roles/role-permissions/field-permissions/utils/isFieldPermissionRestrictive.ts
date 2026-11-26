import { type FieldPermission } from '~/generated-metadata/graphql';

export const isFieldPermissionRestrictive = ({
  canReadFieldValue,
  canUpdateFieldValue,
  restrictFieldValueToCreator,
}: Pick<
  FieldPermission,
  'canReadFieldValue' | 'canUpdateFieldValue' | 'restrictFieldValueToCreator'
>) =>
  canReadFieldValue === false ||
  canUpdateFieldValue === false ||
  restrictFieldValueToCreator === true;

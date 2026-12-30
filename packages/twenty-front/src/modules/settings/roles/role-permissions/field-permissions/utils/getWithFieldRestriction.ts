import { type FieldRestrictionsManifest } from 'twenty-shared/application';

const getWithFieldListed = ({
  fields = [],
  fieldUniversalIdentifier,
  isListed,
}: {
  fields: string[] | undefined;
  fieldUniversalIdentifier: string;
  isListed: boolean;
}) => [
  ...fields.filter((field) => field !== fieldUniversalIdentifier),
  ...(isListed ? [fieldUniversalIdentifier] : []),
];

export const getWithFieldRestriction = <
  TFieldRestrictions extends FieldRestrictionsManifest,
>({
  fieldRestrictions,
  fieldUniversalIdentifier,
  isUnreadable,
  isUneditable,
  isOwnerRestricted,
}: {
  fieldRestrictions: TFieldRestrictions;
  fieldUniversalIdentifier: string;
  isUnreadable: boolean;
  isUneditable: boolean;
  isOwnerRestricted?: boolean;
}): TFieldRestrictions => ({
  ...fieldRestrictions,
  unreadableFields: getWithFieldListed({
    fields: fieldRestrictions.unreadableFields,
    fieldUniversalIdentifier,
    isListed: isUnreadable,
  }),
  uneditableFields: getWithFieldListed({
    fields: fieldRestrictions.uneditableFields,
    fieldUniversalIdentifier,
    isListed: isUneditable,
  }),
  ...(isOwnerRestricted === undefined
    ? {}
    : {
        ownerRestrictedFields: getWithFieldListed({
          fields: fieldRestrictions.ownerRestrictedFields,
          fieldUniversalIdentifier,
          isListed: isOwnerRestricted,
        }),
      }),
});

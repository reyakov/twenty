import { isNonEmptyString } from '@sniptt/guards';
import { type ObjectRecord } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { computeMorphOrRelationFieldJoinColumnName } from 'src/engine/metadata-modules/field-metadata/utils/compute-morph-or-relation-field-join-column-name.util';
import { type OrmFlatFieldMetadata } from 'src/engine/metadata-modules/flat-field-metadata/types/orm-flat-field-metadata.type';
import { getRecordCreatorWorkspaceMemberId } from 'src/engine/permissions/internal/record-permission-repository/utils/get-record-creator-workspace-member-id.util';

// undefined when the object has no owner field, null when the owner field is empty
export const getRecordOwnerWorkspaceMemberId = ({
  record,
  ownerFieldMetadata,
}: {
  record: ObjectRecord;
  ownerFieldMetadata: OrmFlatFieldMetadata | undefined;
}): string | null | undefined => {
  if (!isDefined(ownerFieldMetadata)) {
    return undefined;
  }

  const relationValue = record[ownerFieldMetadata.name];

  if (
    typeof relationValue === 'object' &&
    relationValue !== null &&
    'id' in relationValue &&
    isNonEmptyString(relationValue.id)
  ) {
    return relationValue.id;
  }

  const rawOwnerWorkspaceMemberId =
    record[
      computeMorphOrRelationFieldJoinColumnName({
        name: ownerFieldMetadata.name,
      })
    ];

  return isNonEmptyString(rawOwnerWorkspaceMemberId)
    ? rawOwnerWorkspaceMemberId
    : null;
};

// A record without an owner falls back to its creator, so it never loses its only entitled viewer
export const isRecordOwnedByWorkspaceMember = ({
  record,
  ownerFieldMetadata,
  workspaceMemberId,
}: {
  record: ObjectRecord;
  ownerFieldMetadata: OrmFlatFieldMetadata | undefined;
  workspaceMemberId: string | undefined;
}): boolean =>
  isNonEmptyString(workspaceMemberId) &&
  (getRecordOwnerWorkspaceMemberId({ record, ownerFieldMetadata }) ??
    getRecordCreatorWorkspaceMemberId(record)) === workspaceMemberId;

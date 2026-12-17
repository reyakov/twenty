import { type FieldMetadataItem } from '@/object-metadata/types/FieldMetadataItem';
import { type ObjectPermissionsByObjectMetadataId } from '@/object-metadata/types/ObjectPermissionsByObjectMetadataId';
import { getFieldPermissions } from '@/object-metadata/utils/getFieldPermissions';
import { getObjectPermissionsForObject } from '@/object-metadata/utils/getObjectPermissionsForObject';
import { isOneToManyRelationFieldReadOnlyDueToTargetUpdatePermission } from '@/object-record/read-only/utils/isOneToManyRelationFieldReadOnlyDueToTargetUpdatePermission';
import { type FieldDefinition } from '@/object-record/record-field/ui/types/FieldDefinition';
import { type FieldMetadata } from '@/object-record/record-field/ui/types/FieldMetadata';
import {
  canAccessThroughAllRecordsOrRlsPermission,
  canAccessThroughAllRecordsPermission,
  canRlsRuleAccessOperation,
  isDefined,
} from 'twenty-shared/utils';

type IsRecordFieldReadOnlyParams = {
  isRecordReadOnly: boolean;
  objectMetadataId: string;
  fieldMetadataItem: Pick<FieldMetadataItem, 'id' | 'isUIEditable'>;
  objectPermissionsByObjectMetadataId: ObjectPermissionsByObjectMetadataId;
  fieldDefinition?: FieldDefinition<FieldMetadata>;
  // Both default to "not granted", so a caller that cannot tell leaves the field read-only
  isOwner?: boolean;
  isOwnerOrSupporter?: boolean;
};

export const isRecordFieldReadOnly = ({
  isRecordReadOnly,
  objectMetadataId,
  fieldMetadataItem,
  objectPermissionsByObjectMetadataId,
  fieldDefinition,
  isOwner = false,
  isOwnerOrSupporter = false,
}: IsRecordFieldReadOnlyParams) => {
  if (isRecordReadOnly || !(fieldMetadataItem.isUIEditable ?? true)) {
    return true;
  }

  const objectPermissions = getObjectPermissionsForObject(
    objectPermissionsByObjectMetadataId,
    objectMetadataId,
  );

  const fieldPermissions = getFieldPermissions({
    objectPermissions,
    fieldMetadataId: fieldMetadataItem.id,
  });

  if (
    !canAccessThroughAllRecordsOrRlsPermission({
      objectRecordsPermissions: objectPermissions,
      operationType: 'update',
    }) ||
    !fieldPermissions.canUpdateField
  ) {
    return true;
  }

  if (
    (fieldPermissions.restrictToOwner && !isOwner) ||
    (fieldPermissions.restrictToOwnerAndSupporter && !isOwnerOrSupporter)
  ) {
    return true;
  }

  if (
    !canAccessThroughAllRecordsPermission({
      objectRecordsPermissions: objectPermissions,
      operationType: 'update',
    }) &&
    (objectPermissions.rowLevelRecordsPermissions ?? [])
      .filter((rule) =>
        canRlsRuleAccessOperation({ rule, operationType: 'update' }),
      )
      .every((rule) =>
        (rule.uneditableFields ?? []).includes(fieldMetadataItem.id),
      )
  ) {
    return true;
  }

  return (
    isDefined(fieldDefinition) &&
    isOneToManyRelationFieldReadOnlyDueToTargetUpdatePermission({
      fieldDefinition,
      objectPermissionsByObjectMetadataId,
    })
  );
};

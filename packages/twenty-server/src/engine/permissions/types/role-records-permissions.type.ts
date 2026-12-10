type ObjectMetadataId = string;

export type RoleRecordsPermissions = {
  canReadAllRecords: boolean;
  canUpdateAllRecords: boolean;
  canSoftDeleteAllRecords: boolean;
  canDestroyAllRecords: boolean;
  restrictRecordsToGroup?: boolean;
  // Every principal carries this system role next to its assigned roles
  isPrincipalBaseAccessRole?: boolean;
  objects: Partial<Record<ObjectMetadataId, ObjectRecordsPermissions>>;
};
import { type ObjectRecordsPermissions } from 'twenty-shared/types';

import { type AllMetadataName } from 'twenty-shared/metadata';

// Kept out of application manifests (toCompare: false) yet written by a workspace update
export const WORKSPACE_UPDATABLE_PROPERTIES_BY_METADATA_NAME: Partial<
  Record<AllMetadataName, readonly string[]>
> = {
  role: ['restrictRecordsToGroup'],
};

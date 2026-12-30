import { Injectable } from '@nestjs/common';

import { type RecordOwnerFieldMaps } from 'src/engine/core-modules/record-ownership/types/record-owner-field-maps.type';
import { WorkspaceCache } from 'src/engine/workspace-cache/decorators/workspace-cache.decorator';
import { WorkspaceCacheProvider } from 'src/engine/workspace-cache/interfaces/workspace-cache-provider.service';
import { type WorkspaceCacheProviderContext } from 'src/engine/workspace-cache/types/workspace-cache-provider-context.type';
import { type WorkspaceCacheRowsRequirement } from 'src/engine/workspace-cache/types/workspace-cache-rows-requirement.type';

const RECORD_OWNER_FIELD_ROWS_REQUIREMENT = {
  recordOwnerField: ['objectMetadataId', 'fieldMetadataId'],
} as const satisfies WorkspaceCacheRowsRequirement;

@Injectable()
@WorkspaceCache('recordOwnerFieldMaps', { packingPonderation: 1 })
export class RecordOwnerFieldMapsCacheService extends WorkspaceCacheProvider<RecordOwnerFieldMaps> {
  override readonly rowsRequirement = RECORD_OWNER_FIELD_ROWS_REQUIREMENT;

  computeForCache({
    rows,
  }: WorkspaceCacheProviderContext<
    typeof RECORD_OWNER_FIELD_ROWS_REQUIREMENT
  >): RecordOwnerFieldMaps {
    const ownerFieldMetadataIdByObjectMetadataId: RecordOwnerFieldMaps['ownerFieldMetadataIdByObjectMetadataId'] =
      {};

    for (const { objectMetadataId, fieldMetadataId } of rows.recordOwnerField) {
      ownerFieldMetadataIdByObjectMetadataId[objectMetadataId] =
        fieldMetadataId;
    }

    return { ownerFieldMetadataIdByObjectMetadataId };
  }
}

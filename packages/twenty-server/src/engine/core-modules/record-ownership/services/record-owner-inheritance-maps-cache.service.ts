import { Injectable } from '@nestjs/common';

import { type RecordOwnerInheritanceMaps } from 'src/engine/core-modules/record-ownership/types/record-owner-inheritance-maps.type';
import { WorkspaceCache } from 'src/engine/workspace-cache/decorators/workspace-cache.decorator';
import { WorkspaceCacheProvider } from 'src/engine/workspace-cache/interfaces/workspace-cache-provider.service';
import { type WorkspaceCacheProviderContext } from 'src/engine/workspace-cache/types/workspace-cache-provider-context.type';
import { type WorkspaceCacheRowsRequirement } from 'src/engine/workspace-cache/types/workspace-cache-rows-requirement.type';

const RECORD_OWNER_INHERITANCE_ROWS_REQUIREMENT = {
  recordOwnerInheritance: ['targetObjectMetadataId', 'relationFieldMetadataId'],
} as const satisfies WorkspaceCacheRowsRequirement;

@Injectable()
@WorkspaceCache('recordOwnerInheritanceMaps', { packingPonderation: 1 })
export class RecordOwnerInheritanceMapsCacheService extends WorkspaceCacheProvider<RecordOwnerInheritanceMaps> {
  override readonly rowsRequirement = RECORD_OWNER_INHERITANCE_ROWS_REQUIREMENT;

  computeForCache({
    rows,
  }: WorkspaceCacheProviderContext<
    typeof RECORD_OWNER_INHERITANCE_ROWS_REQUIREMENT
  >): RecordOwnerInheritanceMaps {
    const relationFieldMetadataIdsByTargetObjectMetadataId: Record<
      string,
      string[]
    > = {};

    for (const {
      targetObjectMetadataId,
      relationFieldMetadataId,
    } of rows.recordOwnerInheritance) {
      const relationFieldMetadataIds =
        relationFieldMetadataIdsByTargetObjectMetadataId[
          targetObjectMetadataId
        ] ?? [];

      relationFieldMetadataIds.push(relationFieldMetadataId);
      relationFieldMetadataIdsByTargetObjectMetadataId[targetObjectMetadataId] =
        relationFieldMetadataIds;
    }

    return { relationFieldMetadataIdsByTargetObjectMetadataId };
  }
}

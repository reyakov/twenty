import { Injectable } from '@nestjs/common';

import { type RecordSupporterInheritanceMaps } from 'src/engine/core-modules/record-ownership/types/record-supporter-inheritance-maps.type';
import { WorkspaceCache } from 'src/engine/workspace-cache/decorators/workspace-cache.decorator';
import { WorkspaceCacheProvider } from 'src/engine/workspace-cache/interfaces/workspace-cache-provider.service';
import { type WorkspaceCacheProviderContext } from 'src/engine/workspace-cache/types/workspace-cache-provider-context.type';
import { type WorkspaceCacheRowsRequirement } from 'src/engine/workspace-cache/types/workspace-cache-rows-requirement.type';

const RECORD_SUPPORTER_INHERITANCE_ROWS_REQUIREMENT = {
  recordSupporterInheritance: [
    'targetObjectMetadataId',
    'relationFieldMetadataId',
  ],
} as const satisfies WorkspaceCacheRowsRequirement;

@Injectable()
@WorkspaceCache('recordSupporterInheritanceMaps', { packingPonderation: 1 })
export class RecordSupporterInheritanceMapsCacheService extends WorkspaceCacheProvider<RecordSupporterInheritanceMaps> {
  override readonly rowsRequirement =
    RECORD_SUPPORTER_INHERITANCE_ROWS_REQUIREMENT;

  computeForCache({
    rows,
  }: WorkspaceCacheProviderContext<
    typeof RECORD_SUPPORTER_INHERITANCE_ROWS_REQUIREMENT
  >): RecordSupporterInheritanceMaps {
    const relationFieldMetadataIdsByTargetObjectMetadataId: Record<
      string,
      string[]
    > = {};

    for (const {
      targetObjectMetadataId,
      relationFieldMetadataId,
    } of rows.recordSupporterInheritance) {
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

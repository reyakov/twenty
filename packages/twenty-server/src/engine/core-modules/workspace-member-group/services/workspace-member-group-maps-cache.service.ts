import { Injectable } from '@nestjs/common';

import { type WorkspaceMemberGroupMaps } from 'src/engine/core-modules/workspace-member-group/types/workspace-member-group-maps.type';
import { WorkspaceCache } from 'src/engine/workspace-cache/decorators/workspace-cache.decorator';
import { WorkspaceCacheProvider } from 'src/engine/workspace-cache/interfaces/workspace-cache-provider.service';
import { type WorkspaceCacheProviderContext } from 'src/engine/workspace-cache/types/workspace-cache-provider-context.type';
import { type WorkspaceCacheRowsRequirement } from 'src/engine/workspace-cache/types/workspace-cache-rows-requirement.type';

const WORKSPACE_MEMBER_GROUP_ROWS_REQUIREMENT = {
  workspaceMemberGroupMembership: [
    'workspaceMemberId',
    'workspaceMemberGroupId',
  ],
} as const satisfies WorkspaceCacheRowsRequirement;

@Injectable()
@WorkspaceCache('workspaceMemberGroupMaps', { packingPonderation: 1 })
export class WorkspaceMemberGroupMapsCacheService extends WorkspaceCacheProvider<WorkspaceMemberGroupMaps> {
  override readonly rowsRequirement = WORKSPACE_MEMBER_GROUP_ROWS_REQUIREMENT;

  computeForCache({
    rows,
  }: WorkspaceCacheProviderContext<
    typeof WORKSPACE_MEMBER_GROUP_ROWS_REQUIREMENT
  >): WorkspaceMemberGroupMaps {
    const workspaceMemberGroupIdByWorkspaceMemberId: WorkspaceMemberGroupMaps['workspaceMemberGroupIdByWorkspaceMemberId'] =
      {};
    const workspaceMemberIdsByWorkspaceMemberGroupId: WorkspaceMemberGroupMaps['workspaceMemberIdsByWorkspaceMemberGroupId'] =
      {};

    for (const {
      workspaceMemberId,
      workspaceMemberGroupId,
    } of rows.workspaceMemberGroupMembership) {
      workspaceMemberGroupIdByWorkspaceMemberId[workspaceMemberId] =
        workspaceMemberGroupId;
      (workspaceMemberIdsByWorkspaceMemberGroupId[workspaceMemberGroupId] ??=
        []).push(workspaceMemberId);
    }

    return {
      workspaceMemberGroupIdByWorkspaceMemberId,
      workspaceMemberIdsByWorkspaceMemberGroupId,
    };
  }
}

import { type WorkspaceMemberGroupDTO } from 'src/engine/core-modules/workspace-member-group/dtos/workspace-member-group.dto';
import { type WorkspaceMemberGroupEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.entity';
import { type WorkspaceMemberGroupMembershipEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group-membership.entity';

export const fromWorkspaceMemberGroupEntityToDto = ({
  group,
  workspaceMemberIds,
}: {
  group: WorkspaceMemberGroupEntity;
  workspaceMemberIds: string[];
}): WorkspaceMemberGroupDTO => ({
  id: group.id,
  name: group.name,
  workspaceMemberIds,
  createdAt: group.createdAt,
  updatedAt: group.updatedAt,
});

export const fromWorkspaceMemberGroupEntitiesToDto = ({
  groups,
  memberships,
}: {
  groups: WorkspaceMemberGroupEntity[];
  memberships: Pick<
    WorkspaceMemberGroupMembershipEntity,
    'workspaceMemberId' | 'workspaceMemberGroupId'
  >[];
}): WorkspaceMemberGroupDTO[] =>
  groups.map((group) =>
    fromWorkspaceMemberGroupEntityToDto({
      group,
      workspaceMemberIds: memberships
        .filter(
          ({ workspaceMemberGroupId }) => workspaceMemberGroupId === group.id,
        )
        .map(({ workspaceMemberId }) => workspaceMemberId),
    }),
  );

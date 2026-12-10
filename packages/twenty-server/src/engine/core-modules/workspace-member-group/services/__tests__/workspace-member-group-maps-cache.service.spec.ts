import { WorkspaceMemberGroupMapsCacheService } from 'src/engine/core-modules/workspace-member-group/services/workspace-member-group-maps-cache.service';

describe('WorkspaceMemberGroupMapsCacheService', () => {
  const compute = (
    workspaceMemberGroupMembership: {
      workspaceMemberId: string;
      workspaceMemberGroupId: string;
    }[],
  ) =>
    new WorkspaceMemberGroupMapsCacheService().computeForCache({
      workspaceId: 'workspace-id',
      rows: { workspaceMemberGroupMembership },
    });

  it('maps each member to its group and each group to its members', () => {
    expect(
      compute([
        { workspaceMemberId: 'member-1', workspaceMemberGroupId: 'group-1' },
        { workspaceMemberId: 'member-2', workspaceMemberGroupId: 'group-1' },
        { workspaceMemberId: 'member-3', workspaceMemberGroupId: 'group-2' },
      ]),
    ).toEqual({
      workspaceMemberGroupIdByWorkspaceMemberId: {
        'member-1': 'group-1',
        'member-2': 'group-1',
        'member-3': 'group-2',
      },
      workspaceMemberIdsByWorkspaceMemberGroupId: {
        'group-1': ['member-1', 'member-2'],
        'group-2': ['member-3'],
      },
    });
  });

  it('returns empty maps without memberships', () => {
    expect(compute([])).toEqual({
      workspaceMemberGroupIdByWorkspaceMemberId: {},
      workspaceMemberIdsByWorkspaceMemberGroupId: {},
    });
  });
});

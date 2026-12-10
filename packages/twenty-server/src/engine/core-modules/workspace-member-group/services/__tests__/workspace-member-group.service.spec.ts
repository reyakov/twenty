import { Test } from '@nestjs/testing';

import { WorkspaceMemberGroupEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.entity';
import { WorkspaceMemberGroupException } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.exception';
import { WorkspaceMemberGroupMembershipEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group-membership.entity';
import { WorkspaceMemberGroupService } from 'src/engine/core-modules/workspace-member-group/services/workspace-member-group.service';
import { getWorkspaceScopedRepositoryToken } from 'src/engine/twenty-orm/workspace-scoped-repository/get-workspace-scoped-repository-token.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

const WORKSPACE_ID = 'workspace-id';
const GROUP_ID = 'group-id';
const OTHER_GROUP_ID = 'other-group-id';
const MEMBER_ID = 'member-id';
const TEAMMATE_ID = 'teammate-id';

const buildGroup = (): WorkspaceMemberGroupEntity =>
  ({
    id: GROUP_ID,
    name: 'Sales',
    workspaceId: WORKSPACE_ID,
    createdAt: new Date(),
    updatedAt: new Date(),
  }) as WorkspaceMemberGroupEntity;

describe('WorkspaceMemberGroupService', () => {
  const workspaceMemberGroupRepository = {
    insertAndReturnOne: jest.fn(),
    findOne: jest.fn(),
    exists: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    find: jest.fn(),
  };
  const workspaceMemberGroupMembershipRepository = {
    find: jest.fn(),
    update: jest.fn(),
    insert: jest.fn(),
    delete: jest.fn(),
  };
  const workspaceCacheService = {
    getOrRecompute: jest.fn(),
    invalidateAndRecompute: jest.fn(),
  };
  let service: WorkspaceMemberGroupService;

  beforeEach(async () => {
    jest.clearAllMocks();
    workspaceMemberGroupRepository.insertAndReturnOne.mockResolvedValue(
      buildGroup(),
    );
    workspaceMemberGroupRepository.findOne.mockResolvedValue(buildGroup());
    workspaceMemberGroupRepository.exists.mockResolvedValue(false);
    workspaceMemberGroupRepository.delete.mockResolvedValue({ affected: 1 });
    workspaceMemberGroupRepository.find.mockResolvedValue([buildGroup()]);
    workspaceMemberGroupMembershipRepository.find.mockResolvedValue([]);
    workspaceMemberGroupMembershipRepository.delete.mockResolvedValue({
      affected: 1,
    });
    workspaceCacheService.getOrRecompute.mockResolvedValue({
      flatWorkspaceMemberMaps: {
        byId: {
          [MEMBER_ID]: { id: MEMBER_ID },
          [TEAMMATE_ID]: { id: TEAMMATE_ID },
        },
      },
    });

    const module = await Test.createTestingModule({
      providers: [
        WorkspaceMemberGroupService,
        {
          provide: getWorkspaceScopedRepositoryToken(
            WorkspaceMemberGroupEntity,
          ),
          useValue: workspaceMemberGroupRepository,
        },
        {
          provide: getWorkspaceScopedRepositoryToken(
            WorkspaceMemberGroupMembershipEntity,
          ),
          useValue: workspaceMemberGroupMembershipRepository,
        },
        { provide: WorkspaceCacheService, useValue: workspaceCacheService },
      ],
    }).compile();

    service = module.get(WorkspaceMemberGroupService);
  });

  it('rejects a name already used by another group', async () => {
    workspaceMemberGroupRepository.exists.mockResolvedValue(true);

    await expect(
      service.createWorkspaceMemberGroup({
        workspaceId: WORKSPACE_ID,
        name: 'Sales',
      }),
    ).rejects.toMatchObject({
      code: 'WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE',
    });
    expect(
      workspaceMemberGroupRepository.insertAndReturnOne,
    ).not.toHaveBeenCalled();
  });

  it('rejects an unknown member before writing anything', async () => {
    await expect(
      service.createWorkspaceMemberGroup({
        workspaceId: WORKSPACE_ID,
        name: 'Sales',
        workspaceMemberIds: ['unknown-member-id'],
      }),
    ).rejects.toBeInstanceOf(WorkspaceMemberGroupException);
    expect(
      workspaceMemberGroupRepository.insertAndReturnOne,
    ).not.toHaveBeenCalled();
    expect(
      workspaceMemberGroupMembershipRepository.insert,
    ).not.toHaveBeenCalled();
  });

  it('moves a member out of their previous group when the list is replaced', async () => {
    workspaceMemberGroupMembershipRepository.find.mockImplementation(
      async (_workspaceId: string, { where }) =>
        'workspaceMemberId' in where
          ? [
              {
                id: 'membership-teammate',
                workspaceMemberId: TEAMMATE_ID,
                workspaceMemberGroupId: OTHER_GROUP_ID,
              },
            ]
          : [
              {
                id: 'membership-teammate',
                workspaceMemberId: TEAMMATE_ID,
                workspaceMemberGroupId: GROUP_ID,
              },
            ],
    );

    const workspaceMemberGroup = await service.createWorkspaceMemberGroup({
      workspaceId: WORKSPACE_ID,
      name: 'Sales',
      workspaceMemberIds: [TEAMMATE_ID],
    });

    expect(workspaceMemberGroup.workspaceMemberIds).toEqual([TEAMMATE_ID]);
    expect(
      workspaceMemberGroupMembershipRepository.update,
    ).toHaveBeenCalledWith(
      WORKSPACE_ID,
      { workspaceMemberId: expect.anything() },
      { workspaceMemberGroupId: GROUP_ID },
    );
    expect(
      workspaceMemberGroupMembershipRepository.insert,
    ).not.toHaveBeenCalled();
    expect(
      workspaceMemberGroupMembershipRepository.delete,
    ).toHaveBeenCalledWith(
      WORKSPACE_ID,
      expect.objectContaining({ workspaceMemberGroupId: GROUP_ID }),
    );
  });

  it('removes the membership when a member is set to no group', async () => {
    await expect(
      service.updateWorkspaceMemberGroupMembership({
        workspaceId: WORKSPACE_ID,
        workspaceMemberId: MEMBER_ID,
        workspaceMemberGroupId: null,
      }),
    ).resolves.toBeNull();
    expect(
      workspaceMemberGroupMembershipRepository.delete,
    ).toHaveBeenCalledWith(WORKSPACE_ID, { workspaceMemberId: MEMBER_ID });
    expect(workspaceCacheService.invalidateAndRecompute).toHaveBeenCalledWith(
      WORKSPACE_ID,
      ['workspaceMemberGroupMaps'],
    );
  });

  it('does not recompute the cache when leaving no group', async () => {
    workspaceMemberGroupMembershipRepository.delete.mockResolvedValue({
      affected: 0,
    });

    await expect(
      service.updateWorkspaceMemberGroupMembership({
        workspaceId: WORKSPACE_ID,
        workspaceMemberId: MEMBER_ID,
        workspaceMemberGroupId: null,
      }),
    ).resolves.toBeNull();
    expect(workspaceCacheService.invalidateAndRecompute).not.toHaveBeenCalled();
  });

  it('adds a member without a membership to the group', async () => {
    await expect(
      service.updateWorkspaceMemberGroupMembership({
        workspaceId: WORKSPACE_ID,
        workspaceMemberId: MEMBER_ID,
        workspaceMemberGroupId: GROUP_ID,
      }),
    ).resolves.toBe(GROUP_ID);
    expect(
      workspaceMemberGroupMembershipRepository.insert,
    ).toHaveBeenCalledWith(WORKSPACE_ID, [
      { workspaceMemberId: MEMBER_ID, workspaceMemberGroupId: GROUP_ID },
    ]);
  });

  it('recomputes the group maps after every write', async () => {
    await service.createWorkspaceMemberGroup({
      workspaceId: WORKSPACE_ID,
      name: 'Sales',
      workspaceMemberIds: [MEMBER_ID],
    });
    await service.updateWorkspaceMemberGroup({
      workspaceId: WORKSPACE_ID,
      workspaceMemberGroupId: GROUP_ID,
      workspaceMemberIds: [MEMBER_ID],
    });
    await service.deleteWorkspaceMemberGroup({
      workspaceId: WORKSPACE_ID,
      workspaceMemberGroupId: GROUP_ID,
    });

    expect(workspaceCacheService.invalidateAndRecompute).toHaveBeenCalledTimes(
      3,
    );
    expect(
      workspaceCacheService.invalidateAndRecompute,
    ).toHaveBeenNthCalledWith(1, WORKSPACE_ID, ['workspaceMemberGroupMaps']);
    expect(
      workspaceCacheService.invalidateAndRecompute,
    ).toHaveBeenNthCalledWith(3, WORKSPACE_ID, ['workspaceMemberGroupMaps']);
  });
});

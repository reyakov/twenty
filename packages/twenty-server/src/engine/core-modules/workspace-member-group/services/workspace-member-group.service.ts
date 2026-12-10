import { Injectable } from '@nestjs/common';

import { isNull } from '@sniptt/guards';
import { isDefined } from 'twenty-shared/utils';
import { In, Not } from 'typeorm';

import { type CreateWorkspaceMemberGroupInput } from 'src/engine/core-modules/workspace-member-group/dtos/create-workspace-member-group.input';
import { type UpdateWorkspaceMemberGroupInput } from 'src/engine/core-modules/workspace-member-group/dtos/update-workspace-member-group.input';
import { type WorkspaceMemberGroupDTO } from 'src/engine/core-modules/workspace-member-group/dtos/workspace-member-group.dto';
import { WorkspaceMemberGroupEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.entity';
import { WorkspaceMemberGroupMembershipEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group-membership.entity';
import {
  WorkspaceMemberGroupException,
  WorkspaceMemberGroupExceptionCode,
} from 'src/engine/core-modules/workspace-member-group/workspace-member-group.exception';
import { fromWorkspaceMemberGroupEntitiesToDto } from 'src/engine/core-modules/workspace-member-group/utils/from-workspace-member-group-entities-to-dto.util';
import { InjectWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/inject-workspace-scoped-repository.decorator';
import { type WorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/workspace-scoped-repository';
import { isUniqueViolationError } from 'src/engine/workspace-query-executor/utils/is-unique-violation-error.util';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';

@Injectable()
export class WorkspaceMemberGroupService {
  constructor(
    @InjectWorkspaceScopedRepository(WorkspaceMemberGroupEntity)
    private readonly workspaceMemberGroupRepository: WorkspaceScopedRepository<WorkspaceMemberGroupEntity>,
    @InjectWorkspaceScopedRepository(WorkspaceMemberGroupMembershipEntity)
    private readonly workspaceMemberGroupMembershipRepository: WorkspaceScopedRepository<WorkspaceMemberGroupMembershipEntity>,
    private readonly workspaceCacheService: WorkspaceCacheService,
  ) {}

  async findWorkspaceMemberGroups({
    workspaceId,
  }: {
    workspaceId: string;
  }): Promise<WorkspaceMemberGroupDTO[]> {
    const [groups, memberships] = await Promise.all([
      this.workspaceMemberGroupRepository.find(workspaceId, {
        order: { name: 'ASC' },
      }),
      this.workspaceMemberGroupMembershipRepository.find(workspaceId),
    ]);

    return fromWorkspaceMemberGroupEntitiesToDto({ groups, memberships });
  }

  async createWorkspaceMemberGroup({
    workspaceId,
    name,
    workspaceMemberIds = [],
  }: CreateWorkspaceMemberGroupInput & {
    workspaceId: string;
  }): Promise<WorkspaceMemberGroupDTO> {
    const trimmedName = name.trim();
    const uniqueWorkspaceMemberIds = [...new Set(workspaceMemberIds)];

    await this.assertWorkspaceMembersExistOrThrow({
      workspaceId,
      workspaceMemberIds: uniqueWorkspaceMemberIds,
    });
    await this.assertGroupNameIsAvailableOrThrow({
      workspaceId,
      name: trimmedName,
    });

    let groupId: string;

    try {
      groupId = (
        await this.workspaceMemberGroupRepository.insertAndReturnOne(
          workspaceId,
          { name: trimmedName },
        )
      ).id;
    } catch (error) {
      if (isUniqueViolationError(error)) {
        throw new WorkspaceMemberGroupException(
          'Workspace member group name already in use',
          WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE,
        );
      }

      throw error;
    }

    await this.setGroupMembers({
      workspaceId,
      workspaceMemberGroupId: groupId,
      workspaceMemberIds: uniqueWorkspaceMemberIds,
    });

    return this.findWorkspaceMemberGroupDtoOrThrow({
      workspaceId,
      workspaceMemberGroupId: groupId,
    });
  }

  async updateWorkspaceMemberGroup({
    workspaceId,
    workspaceMemberGroupId,
    name,
    workspaceMemberIds,
  }: UpdateWorkspaceMemberGroupInput & {
    workspaceId: string;
  }): Promise<WorkspaceMemberGroupDTO> {
    const group = await this.findWorkspaceMemberGroupOrThrow({
      workspaceId,
      workspaceMemberGroupId,
    });
    const nextName = isDefined(name) ? name.trim() : group.name;
    const nextWorkspaceMemberIds = isDefined(workspaceMemberIds)
      ? [...new Set(workspaceMemberIds)]
      : undefined;

    if (isDefined(nextWorkspaceMemberIds)) {
      await this.assertWorkspaceMembersExistOrThrow({
        workspaceId,
        workspaceMemberIds: nextWorkspaceMemberIds,
      });
    }

    if (nextName !== group.name) {
      await this.assertGroupNameIsAvailableOrThrow({
        workspaceId,
        name: nextName,
      });

      try {
        await this.workspaceMemberGroupRepository.update(
          workspaceId,
          { id: group.id },
          { name: nextName },
        );
      } catch (error) {
        if (isUniqueViolationError(error)) {
          throw new WorkspaceMemberGroupException(
            'Workspace member group name already in use',
            WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE,
          );
        }

        throw error;
      }
    }

    if (isDefined(nextWorkspaceMemberIds)) {
      await this.setGroupMembers({
        workspaceId,
        workspaceMemberGroupId: group.id,
        workspaceMemberIds: nextWorkspaceMemberIds,
      });
    }

    return this.findWorkspaceMemberGroupDtoOrThrow({
      workspaceId,
      workspaceMemberGroupId: group.id,
    });
  }

  async deleteWorkspaceMemberGroup({
    workspaceId,
    workspaceMemberGroupId,
  }: {
    workspaceId: string;
    workspaceMemberGroupId: string;
  }): Promise<string> {
    await this.findWorkspaceMemberGroupOrThrow({
      workspaceId,
      workspaceMemberGroupId,
    });

    // Memberships are removed by the foreign key cascade
    await this.workspaceMemberGroupRepository.delete(workspaceId, {
      id: workspaceMemberGroupId,
    });
    await this.invalidateGroupMapsCache(workspaceId);

    return workspaceMemberGroupId;
  }

  async updateWorkspaceMemberGroupMembership({
    workspaceId,
    workspaceMemberId,
    workspaceMemberGroupId,
  }: {
    workspaceId: string;
    workspaceMemberId: string;
    workspaceMemberGroupId: string | null;
  }): Promise<string | null> {
    if (isNull(workspaceMemberGroupId)) {
      const { affected } =
        await this.workspaceMemberGroupMembershipRepository.delete(
          workspaceId,
          { workspaceMemberId },
        );

      if (affected === 0) {
        return null;
      }

      await this.invalidateGroupMapsCache(workspaceId);

      return null;
    }

    const group = await this.findWorkspaceMemberGroupOrThrow({
      workspaceId,
      workspaceMemberGroupId,
    });
    const memberships =
      await this.workspaceMemberGroupMembershipRepository.find(workspaceId, {
        where: { workspaceMemberGroupId: group.id },
      });

    await this.setGroupMembers({
      workspaceId,
      workspaceMemberGroupId: group.id,
      workspaceMemberIds: [
        ...memberships.map(({ workspaceMemberId: id }) => id),
        workspaceMemberId,
      ],
    });

    return group.id;
  }

  // update → insert → delete: a failure midway must never leave a member without a group, because a groupless member sees every record
  private async setGroupMembers({
    workspaceId,
    workspaceMemberGroupId,
    workspaceMemberIds,
  }: {
    workspaceId: string;
    workspaceMemberGroupId: string;
    workspaceMemberIds: string[];
  }) {
    const existingMemberships =
      workspaceMemberIds.length === 0
        ? []
        : await this.workspaceMemberGroupMembershipRepository.find(
            workspaceId,
            {
              where: { workspaceMemberId: In(workspaceMemberIds) },
            },
          );
    const existingWorkspaceMemberIds = existingMemberships.map(
      ({ workspaceMemberId }) => workspaceMemberId,
    );
    const existingWorkspaceMemberIdSet = new Set(existingWorkspaceMemberIds);

    if (existingWorkspaceMemberIds.length > 0) {
      await this.workspaceMemberGroupMembershipRepository.update(
        workspaceId,
        { workspaceMemberId: In(existingWorkspaceMemberIds) },
        { workspaceMemberGroupId },
      );
    }

    const workspaceMemberIdsToInsert = workspaceMemberIds.filter(
      (workspaceMemberId) =>
        !existingWorkspaceMemberIdSet.has(workspaceMemberId),
    );

    if (workspaceMemberIdsToInsert.length > 0) {
      await this.workspaceMemberGroupMembershipRepository.insert(
        workspaceId,
        workspaceMemberIdsToInsert.map((workspaceMemberId) => ({
          workspaceMemberId,
          workspaceMemberGroupId,
        })),
      );
    }

    await this.workspaceMemberGroupMembershipRepository.delete(
      workspaceId,
      workspaceMemberIds.length === 0
        ? { workspaceMemberGroupId }
        : {
            workspaceMemberGroupId,
            workspaceMemberId: Not(In(workspaceMemberIds)),
          },
    );
    await this.invalidateGroupMapsCache(workspaceId);
  }

  private async findWorkspaceMemberGroupDtoOrThrow({
    workspaceId,
    workspaceMemberGroupId,
  }: {
    workspaceId: string;
    workspaceMemberGroupId: string;
  }): Promise<WorkspaceMemberGroupDTO> {
    const [group, memberships] = await Promise.all([
      this.findWorkspaceMemberGroupOrThrow({
        workspaceId,
        workspaceMemberGroupId,
      }),
      this.workspaceMemberGroupMembershipRepository.find(workspaceId, {
        where: { workspaceMemberGroupId },
      }),
    ]);

    return fromWorkspaceMemberGroupEntitiesToDto({
      groups: [group],
      memberships,
    })[0];
  }

  private async findWorkspaceMemberGroupOrThrow({
    workspaceId,
    workspaceMemberGroupId,
  }: {
    workspaceId: string;
    workspaceMemberGroupId: string;
  }): Promise<WorkspaceMemberGroupEntity> {
    const group = await this.workspaceMemberGroupRepository.findOne(
      workspaceId,
      { where: { id: workspaceMemberGroupId } },
    );

    if (!isDefined(group)) {
      throw new WorkspaceMemberGroupException(
        'Workspace member group not found',
        WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NOT_FOUND,
      );
    }

    return group;
  }

  private async assertGroupNameIsAvailableOrThrow({
    workspaceId,
    name,
  }: {
    workspaceId: string;
    name: string;
  }): Promise<void> {
    const isNameAlreadyInUse = await this.workspaceMemberGroupRepository.exists(
      workspaceId,
      { where: { name } },
    );

    if (isNameAlreadyInUse) {
      throw new WorkspaceMemberGroupException(
        'Workspace member group name already in use',
        WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_GROUP_NAME_ALREADY_IN_USE,
      );
    }
  }

  // A deactivated member may stay listed: the settings UI no longer shows them, so rejecting their id would block every edit of the group
  private async assertWorkspaceMembersExistOrThrow({
    workspaceId,
    workspaceMemberIds,
  }: {
    workspaceId: string;
    workspaceMemberIds: string[];
  }): Promise<void> {
    if (workspaceMemberIds.length === 0) {
      return;
    }

    const { flatWorkspaceMemberMaps } =
      await this.workspaceCacheService.getOrRecompute(workspaceId, [
        'flatWorkspaceMemberMaps',
      ]);
    const isEveryWorkspaceMemberKnown = workspaceMemberIds.every(
      (workspaceMemberId) =>
        isDefined(flatWorkspaceMemberMaps.byId[workspaceMemberId]),
    );

    if (!isEveryWorkspaceMemberKnown) {
      throw new WorkspaceMemberGroupException(
        'Workspace member not found',
        WorkspaceMemberGroupExceptionCode.WORKSPACE_MEMBER_NOT_FOUND,
      );
    }
  }

  private async invalidateGroupMapsCache(workspaceId: string): Promise<void> {
    await this.workspaceCacheService.invalidateAndRecompute(workspaceId, [
      'workspaceMemberGroupMaps',
    ]);
  }
}

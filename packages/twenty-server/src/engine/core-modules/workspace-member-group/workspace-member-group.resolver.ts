import { UseGuards, UsePipes } from '@nestjs/common';
import { Args, Mutation, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { ResolverValidationPipe } from 'src/engine/core-modules/graphql/pipes/resolver-validation.pipe';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { WORKSPACE_MEMBER_GROUP_ACCESS_POLICY } from 'src/engine/core-modules/workspace-member-group/constants/workspace-member-group-access-policy.constant';
import { CreateWorkspaceMemberGroupInput } from 'src/engine/core-modules/workspace-member-group/dtos/create-workspace-member-group.input';
import { UpdateWorkspaceMemberGroupInput } from 'src/engine/core-modules/workspace-member-group/dtos/update-workspace-member-group.input';
import { WorkspaceMemberGroupDTO } from 'src/engine/core-modules/workspace-member-group/dtos/workspace-member-group.dto';
import { WorkspaceMemberGroupService } from 'src/engine/core-modules/workspace-member-group/services/workspace-member-group.service';
import { WorkspaceMemberGroupException } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.exception';
import { workspaceMemberGroupGraphqlApiExceptionHandler } from 'src/engine/core-modules/workspace-member-group/utils/workspace-member-group-graphql-api-exception-handler.util';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';

@MetadataResolver()
@UsePipes(ResolverValidationPipe)
@UseGuards(AccessPolicyGuard(WORKSPACE_MEMBER_GROUP_ACCESS_POLICY))
export class WorkspaceMemberGroupResolver {
  constructor(
    private readonly workspaceMemberGroupService: WorkspaceMemberGroupService,
  ) {}

  @Query(() => [WorkspaceMemberGroupDTO])
  async workspaceMemberGroups(
    @AuthWorkspace() workspace: WorkspaceEntity,
  ): Promise<WorkspaceMemberGroupDTO[]> {
    return this.handleWorkspaceMemberGroupException(() =>
      this.workspaceMemberGroupService.findWorkspaceMemberGroups({
        workspaceId: workspace.id,
      }),
    );
  }

  @Mutation(() => WorkspaceMemberGroupDTO)
  async createWorkspaceMemberGroup(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('input') input: CreateWorkspaceMemberGroupInput,
  ): Promise<WorkspaceMemberGroupDTO> {
    return this.handleWorkspaceMemberGroupException(() =>
      this.workspaceMemberGroupService.createWorkspaceMemberGroup({
        workspaceId: workspace.id,
        ...input,
      }),
    );
  }

  @Mutation(() => WorkspaceMemberGroupDTO)
  async updateWorkspaceMemberGroup(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('input') input: UpdateWorkspaceMemberGroupInput,
  ): Promise<WorkspaceMemberGroupDTO> {
    return this.handleWorkspaceMemberGroupException(() =>
      this.workspaceMemberGroupService.updateWorkspaceMemberGroup({
        workspaceId: workspace.id,
        ...input,
      }),
    );
  }

  @Mutation(() => UUIDScalarType)
  async deleteWorkspaceMemberGroup(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('workspaceMemberGroupId', { type: () => UUIDScalarType })
    workspaceMemberGroupId: string,
  ): Promise<string> {
    return this.handleWorkspaceMemberGroupException(() =>
      this.workspaceMemberGroupService.deleteWorkspaceMemberGroup({
        workspaceId: workspace.id,
        workspaceMemberGroupId,
      }),
    );
  }

  @Mutation(() => UUIDScalarType, { nullable: true })
  async updateWorkspaceMemberGroupMembership(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('workspaceMemberId', { type: () => UUIDScalarType })
    workspaceMemberId: string,
    @Args('workspaceMemberGroupId', {
      type: () => UUIDScalarType,
      nullable: true,
    })
    workspaceMemberGroupId: string | null,
  ): Promise<string | null> {
    return this.handleWorkspaceMemberGroupException(() =>
      this.workspaceMemberGroupService.updateWorkspaceMemberGroupMembership({
        workspaceId: workspace.id,
        workspaceMemberId,
        workspaceMemberGroupId,
      }),
    );
  }

  private async handleWorkspaceMemberGroupException<TResult>(
    change: () => Promise<TResult>,
  ): Promise<TResult> {
    try {
      return await change();
    } catch (error) {
      if (error instanceof WorkspaceMemberGroupException) {
        workspaceMemberGroupGraphqlApiExceptionHandler(error);
      }

      throw error;
    }
  }
}

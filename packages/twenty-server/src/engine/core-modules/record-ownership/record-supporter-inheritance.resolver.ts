import { UseGuards, UsePipes } from '@nestjs/common';
import { Args, Mutation, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { RECORD_OWNER_FIELD_SETTINGS_ACCESS_POLICY } from 'src/engine/core-modules/record-ownership/constants/record-ownership-access-policy.constant';
import {
  RecordSupporterInheritancePathDTO,
  SetRecordSupporterInheritancePathsInput,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnershipException } from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { recordOwnershipGraphqlApiExceptionHandler } from 'src/engine/core-modules/record-ownership/utils/record-ownership-graphql-api-exception-handler.util';
import { ResolverValidationPipe } from 'src/engine/core-modules/graphql/pipes/resolver-validation.pipe';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';

@MetadataResolver()
@UsePipes(ResolverValidationPipe)
@UseGuards(AccessPolicyGuard(RECORD_OWNER_FIELD_SETTINGS_ACCESS_POLICY))
export class RecordSupporterInheritanceResolver {
  constructor(
    private readonly recordOwnershipService: RecordOwnershipService,
  ) {}

  @Query(() => [RecordSupporterInheritancePathDTO])
  async recordSupporterInheritancePaths(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('objectMetadataId', { type: () => UUIDScalarType })
    objectMetadataId: string,
  ): Promise<RecordSupporterInheritancePathDTO[]> {
    return this.handleRecordOwnershipException(() =>
      this.recordOwnershipService.findSupporterInheritancePaths({
        workspaceId: workspace.id,
        objectMetadataId,
      }),
    );
  }

  @Mutation(() => [RecordSupporterInheritancePathDTO])
  async setRecordSupporterInheritancePaths(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('input') input: SetRecordSupporterInheritancePathsInput,
  ): Promise<RecordSupporterInheritancePathDTO[]> {
    return this.handleRecordOwnershipException(() =>
      this.recordOwnershipService.setSupporterInheritancePaths({
        workspaceId: workspace.id,
        targetObjectMetadataId: input.targetObjectMetadataId,
        relationFieldMetadataIds: input.relationFieldMetadataIds,
      }),
    );
  }

  private async handleRecordOwnershipException<TResult>(
    change: () => Promise<TResult>,
  ): Promise<TResult> {
    try {
      return await change();
    } catch (error) {
      if (error instanceof RecordOwnershipException) {
        recordOwnershipGraphqlApiExceptionHandler(error);
      }
      throw error;
    }
  }
}

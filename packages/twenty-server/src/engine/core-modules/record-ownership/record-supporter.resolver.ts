import { UseGuards, UsePipes } from '@nestjs/common';
import { Args, Mutation, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import { isUserAuthContext } from 'src/engine/core-modules/auth/guards/is-user-auth-context.guard';
import { type WorkspaceAuthContext } from 'src/engine/core-modules/auth/types/workspace-auth-context.type';
import { RECORD_SUPPORTER_ACCESS_POLICY } from 'src/engine/core-modules/record-ownership/constants/record-ownership-access-policy.constant';
import {
  RecordOwnerFieldChoiceDTO,
  RecordSupportersDTO,
  SupportedRecordsDTO,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import { RecordOwnershipException } from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { RecordSupporterService } from 'src/engine/core-modules/record-ownership/services/record-supporter.service';
import { recordOwnershipGraphqlApiExceptionHandler } from 'src/engine/core-modules/record-ownership/utils/record-ownership-graphql-api-exception-handler.util';
import { ResolverValidationPipe } from 'src/engine/core-modules/graphql/pipes/resolver-validation.pipe';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthContext } from 'src/engine/decorators/auth/auth-context.decorator';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';

@MetadataResolver()
@UsePipes(ResolverValidationPipe)
@UseGuards(AccessPolicyGuard(RECORD_SUPPORTER_ACCESS_POLICY))
export class RecordSupporterResolver {
  constructor(
    private readonly recordOwnershipService: RecordOwnershipService,
    private readonly recordSupporterService: RecordSupporterService,
  ) {}

  @Query(() => RecordSupportersDTO)
  async recordSupporters(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @AuthContext() authContext: WorkspaceAuthContext,
    @Args('objectMetadataId', { type: () => UUIDScalarType })
    objectMetadataId: string,
    @Args('recordId', { type: () => UUIDScalarType })
    recordId: string,
  ): Promise<RecordSupportersDTO> {
    return this.handleRecordOwnershipException(() =>
      this.recordSupporterService.findReadableRecordSupporters({
        authContext,
        objectMetadataId,
        recordId,
      }),
    );
  }

  @Query(() => [SupportedRecordsDTO])
  async supportedRecordIds(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @AuthContext() authContext: WorkspaceAuthContext,
  ): Promise<SupportedRecordsDTO[]> {
    return this.handleRecordOwnershipException(() =>
      this.recordOwnershipService.findSupportedRecords({
        workspaceId: workspace.id,
        workspaceMemberId: isUserAuthContext(authContext)
          ? (authContext.workspaceMemberId ?? '')
          : '',
      }),
    );
  }

  @Query(() => [RecordOwnerFieldChoiceDTO])
  async recordOwnerFieldChoices(
    @AuthWorkspace() workspace: WorkspaceEntity,
  ): Promise<RecordOwnerFieldChoiceDTO[]> {
    const ownerFieldMetadataIdByObjectMetadataId =
      await this.recordOwnershipService.findOwnerFieldMetadataIdByObjectMetadataId(
        { workspaceId: workspace.id },
      );

    return Object.entries(ownerFieldMetadataIdByObjectMetadataId).map(
      ([objectMetadataId, fieldMetadataId]) => ({
        objectMetadataId,
        fieldMetadataId,
      }),
    );
  }

  @Mutation(() => RecordSupportersDTO)
  async setRecordSupporters(
    @AuthContext() authContext: WorkspaceAuthContext,
    @Args('objectMetadataId', { type: () => UUIDScalarType })
    objectMetadataId: string,
    @Args('recordId', { type: () => UUIDScalarType })
    recordId: string,
    @Args('workspaceMemberIds', { type: () => [UUIDScalarType] })
    workspaceMemberIds: string[],
  ): Promise<RecordSupportersDTO> {
    return this.handleRecordOwnershipException(() =>
      this.recordSupporterService.setRecordSupporters({
        authContext,
        objectMetadataId,
        recordId,
        workspaceMemberIds,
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

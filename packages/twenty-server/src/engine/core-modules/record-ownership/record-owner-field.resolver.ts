import { UseGuards, UsePipes } from '@nestjs/common';
import { Args, Mutation, Query } from '@nestjs/graphql';

import { MetadataResolver } from 'src/engine/api/graphql/graphql-config/decorators/metadata-resolver.decorator';
import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';
import {
  RecordOwnerFieldChoiceDTO,
  RecordOwnerFieldDTO,
  SetRecordOwnerFieldInput,
} from 'src/engine/core-modules/record-ownership/dtos/record-ownership.dto';
import {
  RECORD_OWNER_FIELD_CHOICES_ACCESS_POLICY,
  RECORD_OWNER_FIELD_SETTINGS_ACCESS_POLICY,
} from 'src/engine/core-modules/record-ownership/constants/record-ownership-access-policy.constant';
import { RecordOwnershipException } from 'src/engine/core-modules/record-ownership/record-ownership.exception';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { recordOwnershipGraphqlApiExceptionHandler } from 'src/engine/core-modules/record-ownership/utils/record-ownership-graphql-api-exception-handler.util';
import { ResolverValidationPipe } from 'src/engine/core-modules/graphql/pipes/resolver-validation.pipe';
import { WorkspaceEntity } from 'src/engine/core-modules/workspace/workspace.entity';
import { AuthWorkspace } from 'src/engine/decorators/auth/auth-workspace.decorator';
import { AccessPolicyGuard } from 'src/engine/guards/access-policy.guard';

@MetadataResolver()
@UsePipes(ResolverValidationPipe)
export class RecordOwnerFieldResolver {
  constructor(
    private readonly recordOwnershipService: RecordOwnershipService,
  ) {}

  @Query(() => RecordOwnerFieldDTO)
  @UseGuards(AccessPolicyGuard(RECORD_OWNER_FIELD_SETTINGS_ACCESS_POLICY))
  async recordOwnerField(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('objectMetadataId', { type: () => UUIDScalarType })
    objectMetadataId: string,
  ): Promise<RecordOwnerFieldDTO> {
    return this.handleRecordOwnershipException(() =>
      this.recordOwnershipService.findOwnerField({
        workspaceId: workspace.id,
        objectMetadataId,
      }),
    );
  }

  @Query(() => [RecordOwnerFieldChoiceDTO])
  @UseGuards(AccessPolicyGuard(RECORD_OWNER_FIELD_CHOICES_ACCESS_POLICY))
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

  @Mutation(() => RecordOwnerFieldDTO)
  @UseGuards(AccessPolicyGuard(RECORD_OWNER_FIELD_SETTINGS_ACCESS_POLICY))
  async setRecordOwnerField(
    @AuthWorkspace() workspace: WorkspaceEntity,
    @Args('input') input: SetRecordOwnerFieldInput,
  ): Promise<RecordOwnerFieldDTO> {
    return this.handleRecordOwnershipException(() =>
      this.recordOwnershipService.setOwnerField({
        workspaceId: workspace.id,
        objectMetadataId: input.objectMetadataId,
        ownerFieldMetadataId: input.ownerFieldMetadataId,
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

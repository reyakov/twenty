import { Field, InputType } from '@nestjs/graphql';

import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';

@InputType()
export class UpdateWorkspaceMemberGroupInput {
  @IsUUID()
  @Field(() => UUIDScalarType)
  workspaceMemberGroupId: string;

  @IsString()
  @IsNotEmpty()
  @IsOptional()
  @Field({ nullable: true })
  name?: string;

  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  @Field(() => [UUIDScalarType], { nullable: true })
  workspaceMemberIds?: string[];
}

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
export class CreateWorkspaceMemberGroupInput {
  @IsString()
  @IsNotEmpty()
  @Field()
  name: string;

  @IsArray()
  @IsUUID('all', { each: true })
  @IsOptional()
  @Field(() => [UUIDScalarType], { nullable: true })
  workspaceMemberIds?: string[];
}

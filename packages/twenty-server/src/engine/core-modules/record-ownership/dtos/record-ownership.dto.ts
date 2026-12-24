import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsArray, IsOptional, IsUUID } from 'class-validator';

import { UUIDScalarType } from 'src/engine/api/graphql/workspace-schema-builder/graphql-types/scalars';

@ObjectType('RecordSupporters')
export class RecordSupportersDTO {
  @Field(() => [UUIDScalarType])
  workspaceMemberIds: string[];

  // True for the owner of the record and workspace admins, who are the ones allowed to change its supporters
  @Field(() => Boolean)
  canSet: boolean;
}

@ObjectType('SupportedRecords')
export class SupportedRecordsDTO {
  @Field(() => UUIDScalarType)
  objectMetadataId: string;

  @Field(() => [UUIDScalarType])
  recordIds: string[];
}

// The stored choice of an object with several member relations, read by every member to tell who owns a record
@ObjectType('RecordOwnerFieldChoice')
export class RecordOwnerFieldChoiceDTO {
  @Field(() => UUIDScalarType)
  objectMetadataId: string;

  @Field(() => UUIDScalarType)
  fieldMetadataId: string;
}

@ObjectType('RecordOwnerField')
export class RecordOwnerFieldDTO {
  @Field(() => UUIDScalarType)
  objectMetadataId: string;

  @Field(() => UUIDScalarType, { nullable: true })
  ownerFieldMetadataId: string | null;

  @Field(() => Boolean)
  isCustomized: boolean;

  @Field(() => [UUIDScalarType])
  candidateFieldMetadataIds: string[];
}

@InputType('SetRecordOwnerFieldInput')
export class SetRecordOwnerFieldInput {
  @IsUUID()
  @Field(() => UUIDScalarType)
  objectMetadataId: string;

  // null drops the stored choice, so the object falls back to its convention
  @IsOptional()
  @IsUUID()
  @Field(() => UUIDScalarType, { nullable: true })
  ownerFieldMetadataId: string | null;
}

@ObjectType('RecordSupporterInheritancePath')
export class RecordSupporterInheritancePathDTO {
  @Field(() => UUIDScalarType)
  id: string;

  @Field(() => UUIDScalarType)
  targetObjectMetadataId: string;

  @Field(() => UUIDScalarType)
  relationFieldMetadataId: string;
}

@InputType('SetRecordSupporterInheritancePathsInput')
export class SetRecordSupporterInheritancePathsInput {
  @IsUUID()
  @Field(() => UUIDScalarType)
  targetObjectMetadataId: string;

  @IsArray()
  @Field(() => [UUIDScalarType])
  relationFieldMetadataIds: string[];
}

import { Module } from '@nestjs/common';

import { RecordOwnerFieldResolver } from 'src/engine/core-modules/record-ownership/record-owner-field.resolver';
import { RecordOwnerInheritanceResolver } from 'src/engine/core-modules/record-ownership/record-owner-inheritance.resolver';
import { RecordOwnershipModule } from 'src/engine/core-modules/record-ownership/record-ownership.module';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

@Module({
  imports: [RecordOwnershipModule, PermissionsModule, WorkspaceCacheModule],
  providers: [RecordOwnerFieldResolver, RecordOwnerInheritanceResolver],
})
export class RecordOwnershipApiModule {}

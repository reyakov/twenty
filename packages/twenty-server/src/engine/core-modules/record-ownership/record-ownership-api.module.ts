import { Module } from '@nestjs/common';

import { RecordOwnerFieldResolver } from 'src/engine/core-modules/record-ownership/record-owner-field.resolver';
import { RecordOwnershipModule } from 'src/engine/core-modules/record-ownership/record-ownership.module';
import { RecordSupporterInheritanceResolver } from 'src/engine/core-modules/record-ownership/record-supporter-inheritance.resolver';
import { RecordSupporterResolver } from 'src/engine/core-modules/record-ownership/record-supporter.resolver';
import { RecordSupporterService } from 'src/engine/core-modules/record-ownership/services/record-supporter.service';
import { PermissionsModule } from 'src/engine/permissions/permissions.module';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

@Module({
  imports: [RecordOwnershipModule, PermissionsModule, WorkspaceCacheModule],
  providers: [
    RecordOwnerFieldResolver,
    RecordSupporterInheritanceResolver,
    RecordSupporterResolver,
    RecordSupporterService,
  ],
})
export class RecordOwnershipApiModule {}

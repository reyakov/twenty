import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordSupporterEntity } from 'src/engine/core-modules/record-ownership/record-supporter.entity';
import { RecordOwnerFieldMapsCacheService } from 'src/engine/core-modules/record-ownership/services/record-owner-field-maps-cache.service';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

// Kept free of the permissions module, which reads owner and supporter data from here
@Module({
  imports: [
    TypeOrmModule.forFeature([RecordSupporterEntity, RecordOwnerFieldEntity]),
    WorkspaceCacheModule,
  ],
  providers: [
    RecordOwnerFieldMapsCacheService,
    RecordOwnershipService,
    provideWorkspaceScopedRepository(RecordSupporterEntity),
    provideWorkspaceScopedRepository(RecordOwnerFieldEntity),
  ],
  exports: [RecordOwnershipService],
})
export class RecordOwnershipModule {}

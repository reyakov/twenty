import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordSupporterInheritanceEntity } from 'src/engine/core-modules/record-ownership/record-supporter-inheritance.entity';
import { RecordSupporterEntity } from 'src/engine/core-modules/record-ownership/record-supporter.entity';
import { RecordOwnerFieldMapsCacheService } from 'src/engine/core-modules/record-ownership/services/record-owner-field-maps-cache.service';
import { RecordOwnershipService } from 'src/engine/core-modules/record-ownership/services/record-ownership.service';
import { RecordSupporterInheritanceMapsCacheService } from 'src/engine/core-modules/record-ownership/services/record-supporter-inheritance-maps-cache.service';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

// Kept free of the permissions module, which reads owner and supporter data from here
@Module({
  imports: [
    TypeOrmModule.forFeature([
      RecordSupporterEntity,
      RecordOwnerFieldEntity,
      RecordSupporterInheritanceEntity,
    ]),
    WorkspaceCacheModule,
  ],
  providers: [
    RecordOwnerFieldMapsCacheService,
    RecordSupporterInheritanceMapsCacheService,
    RecordOwnershipService,
    provideWorkspaceScopedRepository(RecordOwnerFieldEntity),
    provideWorkspaceScopedRepository(RecordSupporterInheritanceEntity),
  ],
  exports: [RecordOwnershipService],
})
export class RecordOwnershipModule {}

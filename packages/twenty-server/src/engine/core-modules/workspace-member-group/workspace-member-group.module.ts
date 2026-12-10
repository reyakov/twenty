import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { WorkspaceMemberGroupEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.entity';
import { WorkspaceMemberGroupMembershipEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group-membership.entity';
import { WorkspaceMemberGroupResolver } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.resolver';
import { WorkspaceMemberGroupMapsCacheService } from 'src/engine/core-modules/workspace-member-group/services/workspace-member-group-maps-cache.service';
import { WorkspaceMemberGroupService } from 'src/engine/core-modules/workspace-member-group/services/workspace-member-group.service';
import { provideWorkspaceScopedRepository } from 'src/engine/twenty-orm/workspace-scoped-repository/provide-workspace-scoped-repository';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      WorkspaceMemberGroupEntity,
      WorkspaceMemberGroupMembershipEntity,
    ]),
    WorkspaceCacheModule,
  ],
  providers: [
    WorkspaceMemberGroupMapsCacheService,
    WorkspaceMemberGroupService,
    WorkspaceMemberGroupResolver,
    provideWorkspaceScopedRepository(WorkspaceMemberGroupEntity),
    provideWorkspaceScopedRepository(WorkspaceMemberGroupMembershipEntity),
  ],
})
export class WorkspaceMemberGroupModule {}

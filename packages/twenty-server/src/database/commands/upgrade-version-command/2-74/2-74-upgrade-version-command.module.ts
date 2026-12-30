import { Module } from '@nestjs/common';

import { WorkspaceIteratorModule } from 'src/database/commands/command-runners/workspace-iterator.module';
import { AddMessageIsEditedCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797455735148-add-message-is-edited.command';
import { AddInboxUnassignedViewCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797502389917-add-inbox-unassigned-view.command';
import { CompleteInboxChannelViewsCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797502810955-complete-inbox-channel-views.command';
import { RemoveFavoriteChatsSectionsCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797520425836-remove-favorite-chats-sections.command';
import { RequireCallDirectionAndParticipantRoleCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797525462798-require-call-direction-and-participant-role.command';
import { AddSupporterRelationCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797813759169-add-supporter-relation.command';
import { MakeSupporterFieldsEditableCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797816144516-make-supporter-fields-editable.command';
import { FixSupporterFieldsEditabilityCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1797816782982-fix-supporter-fields-editability.command';
import { CreateRecordSupporterInheritanceTableCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1798099069702-create-record-supporter-inheritance-table.command';
import { ReplaceSupportersWithMultiOwnerAccountOwnerCommand } from 'src/database/commands/upgrade-version-command/2-74/2-74-workspace-command-1800000000002-replace-supporters-with-multi-owner-account-owner.command';
import { ApplicationModule } from 'src/engine/core-modules/application/application.module';
import { AccessGroupComputationModule } from 'src/engine/permissions/internal/access-group/access-group-computation.module';
import { WorkspaceCacheModule } from 'src/engine/workspace-cache/workspace-cache.module';
import { WorkspaceMigrationModule } from 'src/engine/workspace-manager/workspace-migration/workspace-migration.module';

@Module({
  imports: [
    AccessGroupComputationModule,
    ApplicationModule,
    WorkspaceCacheModule,
    WorkspaceIteratorModule,
    WorkspaceMigrationModule,
  ],
  providers: [
    AddMessageIsEditedCommand,
    AddInboxUnassignedViewCommand,
    CompleteInboxChannelViewsCommand,
    RemoveFavoriteChatsSectionsCommand,
    RequireCallDirectionAndParticipantRoleCommand,
    AddSupporterRelationCommand,
    MakeSupporterFieldsEditableCommand,
    FixSupporterFieldsEditabilityCommand,
    CreateRecordSupporterInheritanceTableCommand,
    ReplaceSupportersWithMultiOwnerAccountOwnerCommand,
  ],
})
export class V2_74_UpgradeVersionCommandModule {}

import { Command } from 'nest-commander';

import { ProvisionedWorkspaceCommandRunner } from 'src/database/commands/command-runners/provisioned-workspace.command-runner';
import { WorkspaceIteratorService } from 'src/database/commands/command-runners/workspace-iterator.service';
import { type RunOnWorkspaceArgs } from 'src/database/commands/command-runners/workspace.command-runner';
import { RegisteredWorkspaceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-workspace-command.decorator';

// The supporter standard object was replaced by recordOwner in 2.76; the replacement workspace command converts any legacy supporter data.
@RegisteredWorkspaceCommand('2.74.0', 1797813759169)
@Command({
  name: 'upgrade:2-74:add-supporter-relation',
  description:
    'Historical supporter relation step; supporter metadata is handled by the multi-owner replacement command',
})
export class AddSupporterRelationCommand extends ProvisionedWorkspaceCommandRunner {
  constructor(
    protected readonly workspaceIteratorService: WorkspaceIteratorService,
  ) {
    super(workspaceIteratorService);
  }

  override async runOnWorkspace({
    workspaceId,
  }: RunOnWorkspaceArgs): Promise<void> {
    this.logger.log(
      `Skipping retired supporter relation step for workspace ${workspaceId}; multi-owner replacement handles supporter conversion`,
    );
  }
}

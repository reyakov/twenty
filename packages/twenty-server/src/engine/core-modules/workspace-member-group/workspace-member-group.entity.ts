import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { ADD_WORKSPACE_MEMBER_GROUPS_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-72/add-workspace-member-groups-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

@Entity({ name: 'workspaceMemberGroup', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: ADD_WORKSPACE_MEMBER_GROUPS_UPGRADE_COMMAND_NAME,
})
@Index(
  'IDX_WORKSPACE_MEMBER_GROUP_NAME_WORKSPACE_ID_UNIQUE',
  ['workspaceId', 'name'],
  { unique: true },
)
export class WorkspaceMemberGroupEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar' })
  name: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

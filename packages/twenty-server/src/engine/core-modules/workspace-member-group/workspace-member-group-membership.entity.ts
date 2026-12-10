import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';

import { ADD_WORKSPACE_MEMBER_GROUPS_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-72/add-workspace-member-groups-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { WorkspaceMemberGroupEntity } from 'src/engine/core-modules/workspace-member-group/workspace-member-group.entity';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

@Entity({ name: 'workspaceMemberGroupMembership', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: ADD_WORKSPACE_MEMBER_GROUPS_UPGRADE_COMMAND_NAME,
})
@Index(
  'IDX_WORKSPACE_MEMBER_GROUP_MEMBERSHIP_WORKSPACE_MEMBER_UNIQUE',
  ['workspaceId', 'workspaceMemberId'],
  { unique: true },
)
export class WorkspaceMemberGroupMembershipEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // No foreign key: the member record lives in the workspace schema
  @Column({ type: 'uuid' })
  workspaceMemberId: string;

  @Column({ type: 'uuid' })
  workspaceMemberGroupId: string;

  @ManyToOne(() => WorkspaceMemberGroupEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'workspaceMemberGroupId',
    foreignKeyConstraintName: 'FK_WORKSPACE_MEMBER_GROUP_MEMBERSHIP_GROUP',
  })
  workspaceMemberGroup: Relation<WorkspaceMemberGroupEntity>;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { ADD_RECORD_OWNERSHIP_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-72/add-record-ownership-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

// The record lives in a workspace schema table, so its id is kept without a foreign key
@Entity({ name: 'recordSupporter', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: ADD_RECORD_OWNERSHIP_UPGRADE_COMMAND_NAME,
})
@Index(
  'IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD_MEMBER_UNIQUE',
  ['workspaceId', 'objectMetadataId', 'recordId', 'workspaceMemberId'],
  { unique: true },
)
@Index('IDX_RECORD_SUPPORTER_WORKSPACE_OBJECT_RECORD', [
  'workspaceId',
  'objectMetadataId',
  'recordId',
])
@Index('IDX_RECORD_SUPPORTER_WORKSPACE_MEMBER', [
  'workspaceId',
  'workspaceMemberId',
])
export class RecordSupporterEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  objectMetadataId: string;

  @Column({ type: 'uuid' })
  recordId: string;

  @Column({ type: 'uuid' })
  workspaceMemberId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

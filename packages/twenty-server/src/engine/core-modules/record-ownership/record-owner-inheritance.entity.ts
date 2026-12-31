import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { ADD_RECORD_OWNER_INHERITANCE_UPGRADE_COMMAND_NAME } from 'src/database/commands/upgrade-version-command/2-76/add-record-owner-inheritance-upgrade-command-name.constant';
import { WasIntroducedInUpgrade } from 'src/engine/core-modules/upgrade/decorators/was-introduced-in-upgrade.decorator';
import { WorkspaceRelatedEntity } from 'src/engine/workspace-manager/types/workspace-related-entity.type';

// Explicit one-hop relation path: records of targetObjectMetadataId inherit Account Owners from
// the record they point to through relationFieldMetadataId
@Entity({ name: 'recordOwnerInheritance', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: ADD_RECORD_OWNER_INHERITANCE_UPGRADE_COMMAND_NAME,
})
@Index(
  'IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET_FIELD_UNIQUE',
  ['workspaceId', 'targetObjectMetadataId', 'relationFieldMetadataId'],
  { unique: true },
)
@Index('IDX_RECORD_OWNER_INHERITANCE_WORKSPACE_TARGET', [
  'workspaceId',
  'targetObjectMetadataId',
])
export class RecordOwnerInheritanceEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  targetObjectMetadataId: string;

  @Column({ type: 'uuid' })
  relationFieldMetadataId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

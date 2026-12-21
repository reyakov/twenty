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

@Entity({ name: 'recordOwnerField', schema: 'core' })
@WasIntroducedInUpgrade({
  upgradeCommandName: ADD_RECORD_OWNERSHIP_UPGRADE_COMMAND_NAME,
})
@Index(
  'IDX_RECORD_OWNER_FIELD_WORKSPACE_OBJECT_UNIQUE',
  ['workspaceId', 'objectMetadataId'],
  { unique: true },
)
export class RecordOwnerFieldEntity extends WorkspaceRelatedEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  objectMetadataId: string;

  @Column({ type: 'uuid' })
  fieldMetadataId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

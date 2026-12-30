import { type DataSource, type QueryRunner } from 'typeorm';

import { RegisteredInstanceCommand } from 'src/engine/core-modules/upgrade/decorators/registered-instance-command.decorator';
import { type SlowInstanceCommand } from 'src/engine/core-modules/upgrade/interfaces/slow-instance-command.interface';

@RegisteredInstanceCommand('2.76.0', 1800000000001, { type: 'slow' })
export class MigrateFieldPermissionsAndDropSupporterRestrictionSlowInstanceCommand implements SlowInstanceCommand {
  async runDataMigration(dataSource: DataSource): Promise<void> {
    const columns: { columnName: string }[] = await dataSource.query(
      `SELECT column_name AS "columnName" FROM information_schema.columns WHERE table_schema = 'core' AND table_name = 'fieldPermission' AND column_name = 'restrictFieldValueToOwnerAndSupporter'`,
    );

    if (columns.length === 0) {
      return;
    }

    await dataSource.query(
      `UPDATE "core"."fieldPermission"
       SET "restrictFieldValueToOwner" = CASE WHEN "restrictFieldValueToOwnerAndSupporter" = true THEN true ELSE "restrictFieldValueToOwner" END,
           "restrictFieldValueToOwnerAndSupporter" = NULL
       WHERE "restrictFieldValueToOwnerAndSupporter" IS NOT NULL`,
    );
    await dataSource.query(
      'ALTER TABLE "core"."fieldPermission" DROP COLUMN IF EXISTS "restrictFieldValueToOwnerAndSupporter"',
    );
  }

  public async up(_queryRunner: QueryRunner): Promise<void> {
    return;
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "core"."fieldPermission" ADD COLUMN IF NOT EXISTS "restrictFieldValueToOwnerAndSupporter" boolean',
    );
  }
}

import { randomUUID } from 'crypto';

import { createRecordOwner } from 'test/integration/graphql/utils/create-record-owner.util';
import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { destroyOneOperationFactory } from 'test/integration/graphql/utils/destroy-one-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { deleteOneObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/delete-one-object-metadata.util';
import { createOneObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/create-one-object-metadata.util';
import { findManyFieldsMetadata } from 'test/integration/metadata/suites/field-metadata/utils/find-many-fields-metadata.util';
import { findManyObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/find-many-object-metadata.util';
import { getAppProviderByClassName } from 'test/integration/utils/get-app-provider-by-class-name.util';
import { waitForDeferredWorkspaceOperationsOrThrow } from 'test/integration/utils/wait-for-deferred-workspace-operations-or-throw.util';
import { jestExpectToBeDefined } from 'test/utils/jest-expect-to-be-defined.util.test';
import { FieldMetadataType, RelationType } from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type ReplaceSupportersWithMultiOwnerAccountOwnerCommand } from 'src/database/commands/upgrade-version-command/2-76/2-76-workspace-command-1800000000002-replace-supporters-with-multi-owner-account-owner.command';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { SEED_APPLE_WORKSPACE_ID } from 'src/engine/workspace-manager/dev-seeder/core/constants/seeder-workspaces.constant';
import { WORKSPACE_MEMBER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/data/constants/workspace-member-data-seeds.constant';

const { JONY, TIM } = WORKSPACE_MEMBER_DATA_SEED_IDS;

describe('2-74 workspace command - replace supporters with multi-owner account owner (integration)', () => {
  let command: ReplaceSupportersWithMultiOwnerAccountOwnerCommand;
  const schemaName = getWorkspaceSchemaName(SEED_APPLE_WORKSPACE_ID);
  const companyId = randomUUID();
  let companyObjectMetadataId: string;
  let recordOwnerWorkspaceMemberFieldMetadataId: string;
  let customObjectMetadataId: string | undefined;

  const runCommand = ({ dryRun = false }: { dryRun?: boolean } = {}) =>
    command.runOnWorkspace({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      options: { dryRun },
      index: 0,
      total: 1,
    });

  const findCompanyOwnerWorkspaceMemberIds = async (): Promise<string[]> => {
    const rows: { workspaceMemberId: string }[] =
      await global.testDataSource.query(
        `SELECT "workspaceMemberId" FROM "${schemaName}"."recordOwner"
         WHERE "targetCompanyId" = $1 AND "deletedAt" IS NULL
         ORDER BY "workspaceMemberId"`,
        [companyId],
      );

    return rows.map(({ workspaceMemberId }) => workspaceMemberId);
  };

  beforeAll(async () => {
    command =
      getAppProviderByClassName<ReplaceSupportersWithMultiOwnerAccountOwnerCommand>(
        'ReplaceSupportersWithMultiOwnerAccountOwnerCommand',
      );

    const { objects } = await findManyObjectMetadata({
      expectToFail: false,
      input: { filter: {}, paging: { first: 1000 } },
      gqlFields: `
        id
        nameSingular
        fieldsList {
          id
          name
          type
          settings
          universalIdentifier
        }
      `,
    });

    const companyObject = objects.find(
      (object) => object.nameSingular === 'company',
    );
    const recordOwnerObject = objects.find(
      (object) => object.nameSingular === 'recordOwner',
    );

    jestExpectToBeDefined(companyObject);
    jestExpectToBeDefined(recordOwnerObject);

    companyObjectMetadataId = companyObject.id;
    recordOwnerWorkspaceMemberFieldMetadataId =
      recordOwnerObject.fieldsList?.find(
        (field) => field.name === 'workspaceMember',
      )?.id ?? '';

    const companyResponse = await makeGraphqlApiRequest(
      createOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: 'id',
        data: { id: companyId, name: 'Legacy supporter conversion company' },
      }),
    );

    expect(companyResponse.body.errors).toBeUndefined();

    await createRecordOwner({
      objectMetadataSingularName: 'company',
      recordId: companyId,
      workspaceMemberId: JONY,
    });

    await global.testDataSource.query(
      `CREATE TABLE IF NOT EXISTS core."recordSupporter" (
        "workspaceId" uuid NOT NULL,
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "objectMetadataId" uuid NOT NULL,
        "recordId" uuid NOT NULL,
        "workspaceMemberId" uuid NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_legacy_recordSupporter_test" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_legacy_recordSupporter_test"
          UNIQUE ("workspaceId", "objectMetadataId", "recordId", "workspaceMemberId")
      )`,
    );

    await global.testDataSource.query(
      `INSERT INTO core."recordSupporter"
        ("workspaceId", "objectMetadataId", "recordId", "workspaceMemberId")
       VALUES ($1, $2, $3, $4), ($1, $2, $3, $5)
       ON CONFLICT DO NOTHING`,
      [SEED_APPLE_WORKSPACE_ID, companyObjectMetadataId, companyId, JONY, TIM],
    );
  });

  afterAll(async () => {
    await global.testDataSource.query(
      'DROP TABLE IF EXISTS core."recordSupporter"',
    );
    await global.testDataSource.query(
      `DELETE FROM "${schemaName}"."recordOwner" WHERE "targetCompanyId" = $1`,
      [companyId],
    );

    await makeGraphqlApiRequest(
      destroyOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: 'id',
        recordId: companyId,
      }),
    );

    if (isDefined(customObjectMetadataId)) {
      await deleteOneObjectMetadata({
        input: { idToDelete: customObjectMetadataId },
        gqlFields: 'id',
      });
    }
  });

  it('keeps legacy rows on a dry run', async () => {
    await runCommand({ dryRun: true });

    expect(await findCompanyOwnerWorkspaceMemberIds()).toEqual([JONY]);

    const [{ count }]: { count: string }[] = await global.testDataSource.query(
      `SELECT count(*)::int AS "count" FROM core."recordSupporter"
         WHERE "workspaceId" = $1 AND "objectMetadataId" = $2`,
      [SEED_APPLE_WORKSPACE_ID, companyObjectMetadataId],
    );

    expect(count).toBe(2);
  });

  it('converts legacy supporters into deduplicated owners on a real run', async () => {
    await runCommand();

    expect(await findCompanyOwnerWorkspaceMemberIds()).toEqual(
      [JONY, TIM].sort(),
    );

    const [{ legacyTableName }]: { legacyTableName: string | null }[] =
      await global.testDataSource.query(
        `SELECT to_regclass('core."recordSupporter"')::text AS "legacyTableName"`,
      );

    expect(legacyTableName).toBeNull();

    const { objects } = await findManyObjectMetadata({
      expectToFail: false,
      input: { filter: {}, paging: { first: 1000 } },
      gqlFields: 'id nameSingular fieldsList { id name type settings }',
    });

    expect(
      objects.find((object) => object.nameSingular === 'supporter'),
    ).toBeUndefined();

    const findOwnerFieldSettings = (
      objectNameSingular: string,
      fieldName: string,
    ) =>
      objects
        .find((object) => object.nameSingular === objectNameSingular)
        ?.fieldsList?.find((field) => field.name === fieldName)?.settings;

    const expectedSettings = {
      relationType: RelationType.ONE_TO_MANY,
      junctionTargetFieldId: recordOwnerWorkspaceMemberFieldMetadataId,
    };

    expect(findOwnerFieldSettings('company', 'accountOwner')).toEqual(
      expectedSettings,
    );
    expect(findOwnerFieldSettings('opportunity', 'owner')).toEqual(
      expectedSettings,
    );
    expect(findOwnerFieldSettings('task', 'assignee')).toEqual(
      expectedSettings,
    );
    expect(findOwnerFieldSettings('note', 'accountOwner')).toEqual(
      expectedSettings,
    );

    const legacyOwnerColumns: { column_name: string }[] =
      await global.testDataSource.query(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = $1
           AND table_name IN ('company', 'opportunity', 'task')
           AND column_name IN ('accountOwnerId', 'ownerId', 'assigneeId')`,
        [schemaName],
      );

    expect(legacyOwnerColumns).toEqual([]);
  });

  it('is idempotent on a second run', async () => {
    await runCommand();

    expect(await findCompanyOwnerWorkspaceMemberIds()).toEqual(
      [JONY, TIM].sort(),
    );
  });

  it('gives a newly created custom object its accountOwner junction field', async () => {
    const { data } = await createOneObjectMetadata({
      input: {
        nameSingular: 'partner',
        namePlural: 'partners',
        labelSingular: 'Partner',
        labelPlural: 'Partners',
        icon: 'IconFile',
      },
      gqlFields: 'id',
    });

    customObjectMetadataId = data?.createOneObject.id;
    jestExpectToBeDefined(customObjectMetadataId);

    await waitForDeferredWorkspaceOperationsOrThrow();

    const { fields } = await findManyFieldsMetadata({
      expectToFail: false,
      input: {
        filter: { objectMetadataId: { eq: customObjectMetadataId } },
        paging: { first: 1000 },
      },
      gqlFields: 'id name type settings',
    });

    const accountOwnerField = fields?.find(
      (field: {
        node: { name: string; type: FieldMetadataType; settings: unknown };
      }) => field.node.name === 'accountOwner',
    )?.node;

    expect(accountOwnerField).toBeDefined();
    expect(accountOwnerField.type).toBe(FieldMetadataType.RELATION);
    expect(accountOwnerField.settings).toEqual({
      relationType: RelationType.ONE_TO_MANY,
      junctionTargetFieldId: recordOwnerWorkspaceMemberFieldMetadataId,
    });
  });
});

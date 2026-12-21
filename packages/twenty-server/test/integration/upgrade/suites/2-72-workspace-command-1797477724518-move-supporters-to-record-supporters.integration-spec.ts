import { getAppProviderByClassName } from 'test/integration/utils/get-app-provider-by-class-name.util';
import { getCoreRepository } from 'test/integration/utils/get-core-repository.util';
import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { deleteOneOperationFactory } from 'test/integration/graphql/utils/delete-one-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { createOneObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/create-one-object-metadata.util';
import { createRelationBetweenObjects } from 'test/integration/metadata/suites/object-metadata/utils/create-relation-between-objects.util';
import { deleteOneObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/delete-one-object-metadata.util';
import { deleteOneFieldMetadata } from 'test/integration/metadata/suites/field-metadata/utils/delete-one-field-metadata.util';
import { findManyFieldsMetadata } from 'test/integration/metadata/suites/field-metadata/utils/find-many-fields-metadata.util';
import { findManyObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/find-many-object-metadata.util';
import { upsertRowLevelPermissionRules } from 'test/integration/metadata/suites/row-level-permission-predicate/utils/upsert-row-level-permission-rules.util';
import { createOneRole } from 'test/integration/metadata/suites/role/utils/create-one-role.util';
import { deleteOneRole } from 'test/integration/metadata/suites/role/utils/delete-one-role.util';
import { waitForDeferredWorkspaceOperationsOrThrow } from 'test/integration/utils/wait-for-deferred-workspace-operations-or-throw.util';
import { jestExpectToBeDefined } from 'test/utils/jest-expect-to-be-defined.util.test';
import {
  FieldMetadataType,
  RelationType,
  RowLevelPermissionPredicateOperand,
} from 'twenty-shared/types';
import { isDefined } from 'twenty-shared/utils';

import { type MoveSupportersToRecordSupportersCommand } from 'src/database/commands/upgrade-version-command/2-72/2-72-workspace-command-1797477724518-move-supporters-to-record-supporters.command';
import { RecordOwnerFieldEntity } from 'src/engine/core-modules/record-ownership/record-owner-field.entity';
import { RecordSupporterEntity } from 'src/engine/core-modules/record-ownership/record-supporter.entity';
import { RowLevelPermissionPredicateEntity } from 'src/engine/metadata-modules/row-level-permission-predicate/entities/row-level-permission-predicate.entity';
import { WORKSPACE_MEMBER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/data/constants/workspace-member-data-seeds.constant';
import { SEED_APPLE_WORKSPACE_ID } from 'src/engine/workspace-manager/dev-seeder/core/constants/seeder-workspaces.constant';

const { JONY } = WORKSPACE_MEMBER_DATA_SEED_IDS;
const LEGACY_SUPPORTER_FIELD_NAME = 'nguoiHoTroSupporter';

describe('2-72 workspace command - move supporters to record supporters (integration)', () => {
  let command: MoveSupportersToRecordSupportersCommand;
  let companyObjectMetadataId: string;
  let accountOwnerFieldMetadataId: string;
  let legacySupporterFieldMetadataId: string;
  let suggestedLeadObjectMetadataId: string | undefined;
  let ownerKhiDuyetFieldMetadataId: string | undefined;
  let roleId: string;
  const companyIds: string[] = [];

  const runCommand = ({ dryRun = false }: { dryRun?: boolean } = {}) =>
    command.runOnWorkspace({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      options: { dryRun },
      index: 0,
      total: 1,
    });

  const findLegacySupporterFieldId = async () => {
    const { fields } = await findManyFieldsMetadata({
      expectToFail: false,
      input: {
        filter: { objectMetadataId: { eq: companyObjectMetadataId } },
        paging: { first: 1000 },
      },
      gqlFields: 'id name',
    });

    return fields?.find(
      (field: { node: { name: string; id: string } }) =>
        field.node.name === LEGACY_SUPPORTER_FIELD_NAME,
    )?.node.id as string | undefined;
  };

  // A run that fails before the command runs leaves the field behind, and a name is usable once per object
  const deleteLegacySupporterField = async () => {
    const legacySupporterFieldId = await findLegacySupporterFieldId();

    if (isDefined(legacySupporterFieldId)) {
      await deleteOneFieldMetadata({
        expectToFail: false,
        input: { idToDelete: legacySupporterFieldId },
        gqlFields: 'id',
      });
    }
  };

  const findRecordSupporters = () =>
    getCoreRepository(RecordSupporterEntity).find({
      where: {
        workspaceId: SEED_APPLE_WORKSPACE_ID,
        objectMetadataId: companyObjectMetadataId,
      },
    });

  const findRecordOwnerFields = () =>
    getCoreRepository(RecordOwnerFieldEntity).find({
      where: { workspaceId: SEED_APPLE_WORKSPACE_ID },
      select: { objectMetadataId: true, fieldMetadataId: true },
    });

  beforeAll(async () => {
    command =
      getAppProviderByClassName<MoveSupportersToRecordSupportersCommand>(
        'MoveSupportersToRecordSupportersCommand',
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
        }
      `,
    });

    const companyObjectMetadata = objects.find(
      (object) => object.nameSingular === 'company',
    );
    const workspaceMemberObjectMetadata = objects.find(
      (object) => object.nameSingular === 'workspaceMember',
    );

    jestExpectToBeDefined(companyObjectMetadata);
    jestExpectToBeDefined(workspaceMemberObjectMetadata);
    companyObjectMetadataId = companyObjectMetadata.id;
    const accountOwnerFieldMetadata = companyObjectMetadata.fieldsList?.find(
      (field: { name: string }) => field.name === 'accountOwner',
    );

    jestExpectToBeDefined(accountOwnerFieldMetadata);
    accountOwnerFieldMetadataId = accountOwnerFieldMetadata.id;

    await deleteLegacySupporterField();

    // Rows of an earlier run would otherwise count as results of this one
    await getCoreRepository(RecordSupporterEntity).delete({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      objectMetadataId: companyObjectMetadataId,
    });
    await getCoreRepository(RecordOwnerFieldEntity).delete({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
    });

    await createRelationBetweenObjects({
      objectMetadataId: companyObjectMetadataId,
      targetObjectMetadataId: workspaceMemberObjectMetadata.id,
      type: FieldMetadataType.RELATION,
      relationType: RelationType.MANY_TO_ONE,
      name: LEGACY_SUPPORTER_FIELD_NAME,
      label: 'Legacy supporter',
      targetFieldLabel: 'Legacy supported companies',
    });

    const legacySupporterFieldId = await findLegacySupporterFieldId();

    jestExpectToBeDefined(legacySupporterFieldId);
    legacySupporterFieldMetadataId = legacySupporterFieldId;

    // The command pins the owner of this object by name, and its unique key must also hold on a second run
    const { data: suggestedLeadData } = await createOneObjectMetadata({
      input: {
        nameSingular: 'suggestedLead',
        namePlural: 'suggestedLeads',
        labelSingular: 'Suggested lead',
        labelPlural: 'Suggested leads',
        icon: 'IconFile',
      },
      gqlFields: 'id',
    });

    suggestedLeadObjectMetadataId = suggestedLeadData?.createOneObject.id;
    jestExpectToBeDefined(suggestedLeadObjectMetadataId);

    const ownerKhiDuyetField = await createRelationBetweenObjects({
      objectMetadataId: suggestedLeadObjectMetadataId,
      targetObjectMetadataId: workspaceMemberObjectMetadata.id,
      type: FieldMetadataType.RELATION,
      relationType: RelationType.MANY_TO_ONE,
      name: 'ownerKhiDuyet',
      label: 'Owner at approval',
      targetFieldLabel: 'Approved suggested leads',
    });

    ownerKhiDuyetFieldMetadataId = ownerKhiDuyetField.id;

    const { data: roleData } = await createOneRole({
      expectToFail: false,
      input: {
        label: 'Legacy supporter role',
        description: 'Reads companies it owns or supports',
        icon: 'IconSettings',
        canUpdateAllSettings: false,
        canAccessAllTools: false,
        canReadAllObjectRecords: false,
        canUpdateAllObjectRecords: false,
        canSoftDeleteAllObjectRecords: false,
        canDestroyAllObjectRecords: false,
        canBeAssignedToUsers: true,
        canBeAssignedToAgents: false,
        canBeAssignedToApiKeys: false,
      },
      gqlFields: 'id',
    });

    roleId = roleData?.createOneRole.id;
    jestExpectToBeDefined(roleId);

    await upsertRowLevelPermissionRules({
      expectToFail: false,
      input: {
        roleId,
        objectMetadataId: companyObjectMetadataId,
        rules: [
          {
            canReadRecords: true,
            canUpdateRecords: true,
            predicates: [
              {
                fieldMetadataId: accountOwnerFieldMetadataId,
                operand: RowLevelPermissionPredicateOperand.IS,
                value: {
                  selectedRecordIds: [],
                  isCurrentWorkspaceMemberSelected: true,
                },
              },
            ],
          },
          {
            canReadRecords: true,
            canUpdateRecords: true,
            predicates: [
              {
                fieldMetadataId: legacySupporterFieldMetadataId,
                operand: RowLevelPermissionPredicateOperand.IS,
                value: {
                  selectedRecordIds: [],
                  isCurrentWorkspaceMemberSelected: true,
                },
              },
            ],
          },
        ],
      },
    });

    for (const name of [
      'Legacy supporter company A',
      'Legacy supporter company B',
      'Legacy supporter company without supporter',
    ]) {
      const response = await makeGraphqlApiRequest(
        createOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          data: {
            name,
            ...(name.endsWith('without supporter')
              ? {}
              : { nguoiHoTroSupporterId: JONY }),
          },
        }),
      );

      expect(response.body.errors).toBeUndefined();
      companyIds.push(response.body.data.createCompany.id);
    }
  });

  afterAll(async () => {
    await deleteLegacySupporterField();

    await waitForDeferredWorkspaceOperationsOrThrow();

    await getCoreRepository(RecordSupporterEntity).delete({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      objectMetadataId: companyObjectMetadataId,
    });

    await getCoreRepository(RecordOwnerFieldEntity).delete({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      objectMetadataId: suggestedLeadObjectMetadataId,
    });

    if (isDefined(suggestedLeadObjectMetadataId)) {
      await deleteOneObjectMetadata({
        input: { idToDelete: suggestedLeadObjectMetadataId },
        gqlFields: 'id',
      });
    }

    for (const companyId of companyIds) {
      const response = await makeGraphqlApiRequest(
        deleteOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          recordId: companyId,
        }),
      );

      expect(response.body.errors).toBeUndefined();
    }

    if (roleId) {
      await deleteOneRole({
        expectToFail: false,
        input: { idToDelete: roleId },
      });
    }
  });

  it('keeps the field, its values and its rules on a dry run', async () => {
    await runCommand({ dryRun: true });

    expect(await findLegacySupporterFieldId()).toBe(
      legacySupporterFieldMetadataId,
    );
    expect(await findRecordSupporters()).toEqual([]);
  });

  it('copies the supporters, removes the field and keeps the other rule conditions', async () => {
    await runCommand();

    const recordSupporters = await findRecordSupporters();

    expect(
      recordSupporters
        .map(({ recordId, workspaceMemberId }) => ({
          recordId,
          workspaceMemberId,
        }))
        .sort((supporterA, supporterB) =>
          supporterA.recordId.localeCompare(supporterB.recordId),
        ),
    ).toEqual(
      companyIds
        .slice(0, 2)
        .map((recordId) => ({ recordId, workspaceMemberId: JONY }))
        .sort((supporterA, supporterB) =>
          supporterA.recordId.localeCompare(supporterB.recordId),
        ),
    );

    expect(await findLegacySupporterFieldId()).toBeUndefined();

    const remainingPredicates = await getCoreRepository(
      RowLevelPermissionPredicateEntity,
    ).find({
      where: { workspaceId: SEED_APPLE_WORKSPACE_ID, roleId },
    });

    expect(remainingPredicates).toHaveLength(1);
    expect(remainingPredicates[0].fieldMetadataId).toBe(
      accountOwnerFieldMetadataId,
    );

    expect(await findRecordOwnerFields()).toEqual([
      {
        objectMetadataId: suggestedLeadObjectMetadataId,
        fieldMetadataId: ownerKhiDuyetFieldMetadataId,
      },
    ]);
  });

  it('is a no-op on a second run', async () => {
    await runCommand();

    expect(await findRecordSupporters()).toHaveLength(2);
    expect(await findLegacySupporterFieldId()).toBeUndefined();
    expect(await findRecordOwnerFields()).toHaveLength(1);
  });
});

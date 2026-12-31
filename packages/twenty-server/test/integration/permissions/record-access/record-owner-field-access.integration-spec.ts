import { randomUUID } from 'crypto';

import { createRecordOwner } from 'test/integration/graphql/utils/create-record-owner.util';
import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { deleteOneOperationFactory } from 'test/integration/graphql/utils/delete-one-operation-factory.util';
import { destroyOneOperationFactory } from 'test/integration/graphql/utils/destroy-one-operation-factory.util';
import { findManyOperationFactory } from 'test/integration/graphql/utils/find-many-operation-factory.util';
import { findOneOperationFactory } from 'test/integration/graphql/utils/find-one-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { upsertFieldPermissions } from 'test/integration/metadata/suites/field-permission/utils/upsert-field-permissions.util';
import { findManyObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/find-many-object-metadata.util';
import { revokeObjectRecordsPermissions } from 'test/integration/metadata/suites/object-permission/utils/revoke-object-records-permissions.util';
import { upsertRowLevelPermissionRules } from 'test/integration/metadata/suites/row-level-permission-predicate/utils/upsert-row-level-permission-rules.util';
import { createOneRole } from 'test/integration/metadata/suites/role/utils/create-one-role.util';
import { deleteOneRole } from 'test/integration/metadata/suites/role/utils/delete-one-role.util';
import { updateWorkspaceMemberRole } from 'test/integration/metadata/suites/role/utils/update-workspace-member-role.util';
import { getAppProviderByClassName } from 'test/integration/utils/get-app-provider-by-class-name.util';
import { findUserWorkspaceRoleTargets } from 'test/integration/utils/find-user-workspace-role-targets.util';
import { waitForAllJobsToFinish } from 'test/integration/utils/wait-for-all-jobs-to-finish.util';
import { waitForDeferredWorkspaceOperationsOrThrow } from 'test/integration/utils/wait-for-deferred-workspace-operations-or-throw.util';
import { jestExpectToBeDefined } from 'test/utils/jest-expect-to-be-defined.util.test';
import { RowLevelPermissionPredicateOperand } from 'twenty-shared/types';

import { type AccessTokenService } from 'src/engine/core-modules/auth/token/services/access-token.service';
import { AuthProviderEnum } from 'src/engine/core-modules/workspace/types/workspace.type';
import { getWorkspaceSchemaName } from 'src/engine/workspace-datasource/utils/get-workspace-schema-name.util';
import { SEED_APPLE_WORKSPACE_ID } from 'src/engine/workspace-manager/dev-seeder/core/constants/seeder-workspaces.constant';
import { USER_WORKSPACE_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/core/utils/seed-user-workspaces.util';
import { USER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/core/utils/seed-users.util';
import { WORKSPACE_MEMBER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/data/constants/workspace-member-data-seeds.constant';

const { JONY, TIM, PHIL } = WORKSPACE_MEMBER_DATA_SEED_IDS;

const COMPANY_GQL_FIELDS = `
  id
  name
  annualRevenue {
    amountMicros
  }
  employees
`;

const PERSON_GQL_FIELDS = `
  id
  emails {
    primaryEmail
  }
`;

describe('record owner field access', () => {
  const schemaName = getWorkspaceSchemaName(SEED_APPLE_WORKSPACE_ID);
  const companyWithOwnersId = randomUUID();
  const otherCompanyId = randomUUID();
  const companyIds = [companyWithOwnersId, otherCompanyId];
  const inheritedPersonId = randomUUID();

  let roleId: string;
  let companyObjectMetadataId: string;
  let personObjectMetadataId: string;
  let annualRevenueFieldMetadataId: string;
  let employeesFieldMetadataId: string;
  let personEmailsFieldMetadataId: string;
  let personCompanyFieldMetadataId: string;
  let accountOwnerFieldMetadataId: string;
  let recordOwnerWorkspaceMemberFieldMetadataId: string;
  let workspaceMemberIdFieldMetadataId: string;
  let jonyToken: string;
  let timToken: string;
  let philToken: string;
  let previousRoleIds: Record<string, string>;

  const findCompanyAs = async ({
    token,
    companyId,
  }: {
    token: string;
    companyId: string;
  }) => {
    const response = await makeGraphqlApiRequest(
      findOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: COMPANY_GQL_FIELDS,
        filter: { id: { eq: companyId } },
      }),
      token,
    );

    expect(response.body.errors).toBeUndefined();

    return response.body.data.company as {
      annualRevenue: { amountMicros: number } | null;
      employees: number | null;
    };
  };

  const findVisibleCompanyIdsAs = async ({
    token,
    ids = companyIds,
  }: {
    token: string;
    ids?: string[];
  }) => {
    const response = await makeGraphqlApiRequest(
      findManyOperationFactory({
        objectMetadataSingularName: 'company',
        objectMetadataPluralName: 'companies',
        gqlFields: 'id',
        filter: { id: { in: ids } },
      }),
      token,
    );

    expect(response.body.errors).toBeUndefined();

    return response.body.data.companies.edges
      .map((edge: { node: { id: string } }) => edge.node.id)
      .sort();
  };

  const findCompaniesByOwner = async (workspaceMemberId: string) => {
    const response = await makeGraphqlApiRequest(
      findManyOperationFactory({
        objectMetadataSingularName: 'company',
        objectMetadataPluralName: 'companies',
        gqlFields: 'id',
        filter: {
          id: { in: companyIds },
          accountOwner: {
            workspaceMemberId: { eq: workspaceMemberId },
          },
        },
      }),
    );

    expect(response.body.errors).toBeUndefined();

    return response.body.data.companies.edges
      .map((edge: { node: { id: string } }) => edge.node.id)
      .sort();
  };

  const findRecordOwnerRow = async ({
    companyId,
    workspaceMemberId,
  }: {
    companyId: string;
    workspaceMemberId: string;
  }) => {
    const rows: { id: string }[] = await global.testDataSource.query(
      `SELECT "id" FROM "${schemaName}"."recordOwner"
       WHERE "targetCompanyId" = $1 AND "workspaceMemberId" = $2 AND "deletedAt" IS NULL`,
      [companyId, workspaceMemberId],
    );

    return rows[0];
  };

  beforeAll(async () => {
    previousRoleIds = Object.fromEntries(
      await Promise.all(
        Object.entries({
          [JONY]: USER_WORKSPACE_DATA_SEED_IDS.JONY,
          [TIM]: USER_WORKSPACE_DATA_SEED_IDS.TIM,
          [PHIL]: USER_WORKSPACE_DATA_SEED_IDS.PHIL,
        }).map(async ([workspaceMemberId, userWorkspaceId]) => {
          const [{ roleId }] = await findUserWorkspaceRoleTargets({
            userWorkspaceId,
          });

          return [workspaceMemberId, roleId];
        }),
      ),
    );

    const { data: roleData } = await createOneRole({
      expectToFail: false,
      input: {
        label: 'Multi owner field access test role',
        description: 'Read-only role for multi-owner access tests',
        icon: 'IconSettings',
        canUpdateAllSettings: false,
        canAccessAllTools: false,
        canAccessAllAgentChatChannels: false,
        canReadAllObjectRecords: true,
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

    for (const workspaceMemberId of [JONY, TIM, PHIL]) {
      await updateWorkspaceMemberRole({
        input: { roleId, workspaceMemberId },
        expectToFail: false,
      });
    }

    const accessTokenService =
      getAppProviderByClassName<AccessTokenService>('AccessTokenService');
    const generateMemberToken = async (userId: string) =>
      (
        await accessTokenService.generateAccessToken({
          userId,
          workspaceId: SEED_APPLE_WORKSPACE_ID,
          authProvider: AuthProviderEnum.Password,
        })
      ).token;

    jonyToken = await generateMemberToken(USER_DATA_SEED_IDS.JONY);
    timToken = await generateMemberToken(USER_DATA_SEED_IDS.TIM);
    philToken = await generateMemberToken(USER_DATA_SEED_IDS.PHIL);

    const { objects } = await findManyObjectMetadata({
      expectToFail: false,
      input: { filter: {}, paging: { first: 1000 } },
      gqlFields: 'id nameSingular fieldsList { id name }',
    });

    const companyObjectMetadata = objects.find(
      (object) => object.nameSingular === 'company',
    );
    const personObjectMetadata = objects.find(
      (object) => object.nameSingular === 'person',
    );
    const recordOwnerObjectMetadata = objects.find(
      (object) => object.nameSingular === 'recordOwner',
    );
    const workspaceMemberObjectMetadata = objects.find(
      (object) => object.nameSingular === 'workspaceMember',
    );

    jestExpectToBeDefined(companyObjectMetadata);
    jestExpectToBeDefined(personObjectMetadata);
    jestExpectToBeDefined(recordOwnerObjectMetadata);
    jestExpectToBeDefined(workspaceMemberObjectMetadata);

    companyObjectMetadataId = companyObjectMetadata.id;
    personObjectMetadataId = personObjectMetadata.id;
    const findCompanyFieldId = (name: string) =>
      companyObjectMetadata.fieldsList?.find((field) => field.name === name)
        ?.id;
    const findPersonFieldId = (name: string) =>
      personObjectMetadata.fieldsList?.find((field) => field.name === name)?.id;

    annualRevenueFieldMetadataId = findCompanyFieldId('annualRevenue') ?? '';
    employeesFieldMetadataId = findCompanyFieldId('employees') ?? '';
    personEmailsFieldMetadataId = findPersonFieldId('emails') ?? '';
    personCompanyFieldMetadataId = findPersonFieldId('company') ?? '';
    accountOwnerFieldMetadataId = findCompanyFieldId('accountOwner') ?? '';

    recordOwnerWorkspaceMemberFieldMetadataId =
      recordOwnerObjectMetadata.fieldsList?.find(
        (field) => field.name === 'workspaceMember',
      )?.id ?? '';
    workspaceMemberIdFieldMetadataId =
      workspaceMemberObjectMetadata.fieldsList?.find(
        (field) => field.name === 'id',
      )?.id ?? '';

    jestExpectToBeDefined(annualRevenueFieldMetadataId);
    jestExpectToBeDefined(employeesFieldMetadataId);
    jestExpectToBeDefined(personEmailsFieldMetadataId);
    jestExpectToBeDefined(personCompanyFieldMetadataId);
    jestExpectToBeDefined(accountOwnerFieldMetadataId);
    jestExpectToBeDefined(recordOwnerWorkspaceMemberFieldMetadataId);
    jestExpectToBeDefined(workspaceMemberIdFieldMetadataId);

    await upsertFieldPermissions({
      expectToFail: false,
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: annualRevenueFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner: true,
          },
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: employeesFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner: true,
          },
          {
            objectMetadataId: personObjectMetadataId,
            fieldMetadataId: personEmailsFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner: true,
          },
        ],
      },
    });

    for (const { id, name, ownerWorkspaceMemberIds } of [
      {
        id: companyWithOwnersId,
        name: 'Multi owner company',
        ownerWorkspaceMemberIds: [JONY, TIM],
      },
      {
        id: otherCompanyId,
        name: 'Single owner company',
        ownerWorkspaceMemberIds: [TIM],
      },
    ]) {
      const response = await makeGraphqlApiRequest(
        createOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          data: {
            id,
            name,
            employees: 42,
            annualRevenue: { amountMicros: 5_000_000, currencyCode: 'USD' },
          },
        }),
      );

      expect(response.body.errors).toBeUndefined();

      for (const [
        index,
        workspaceMemberId,
      ] of ownerWorkspaceMemberIds.entries()) {
        await createRecordOwner({
          objectMetadataSingularName: 'company',
          recordId: id,
          workspaceMemberId,
          position: index,
        });
      }
    }

    const createPersonResponse = await makeGraphqlApiRequest(
      createOneOperationFactory({
        objectMetadataSingularName: 'person',
        gqlFields: 'id',
        data: {
          id: inheritedPersonId,
          name: { firstName: 'Inherited', lastName: 'Contact' },
          emails: { primaryEmail: 'inherited@example.com' },
          companyId: companyWithOwnersId,
        },
      }),
    );

    expect(createPersonResponse.body.errors).toBeUndefined();

    await global.testDataSource.query(
      `INSERT INTO core."recordOwnerInheritance" ("workspaceId", "targetObjectMetadataId", "relationFieldMetadataId")
       VALUES ($1, $2, $3)`,
      [
        SEED_APPLE_WORKSPACE_ID,
        personObjectMetadataId,
        personCompanyFieldMetadataId,
      ],
    );
  });

  afterAll(async () => {
    for (const [workspaceMemberId, previousRoleId] of Object.entries(
      previousRoleIds,
    )) {
      await updateWorkspaceMemberRole({
        input: { roleId: previousRoleId, workspaceMemberId },
        expectToFail: false,
      });
    }

    if (roleId) {
      await deleteOneRole({
        expectToFail: false,
        input: { idToDelete: roleId },
      });
    }

    await global.testDataSource.query(
      `DELETE FROM "${schemaName}"."recordOwner" WHERE "targetCompanyId" = ANY($1::uuid[])`,
      [companyIds],
    );
    await global.testDataSource.query(
      `DELETE FROM core."recordOwnerInheritance" WHERE "workspaceId" = $1 AND "targetObjectMetadataId" = $2`,
      [SEED_APPLE_WORKSPACE_ID, personObjectMetadataId],
    );
    await makeGraphqlApiRequest(
      destroyOneOperationFactory({
        objectMetadataSingularName: 'person',
        gqlFields: 'id',
        recordId: inheritedPersonId,
      }),
    );

    for (const companyId of companyIds) {
      await makeGraphqlApiRequest(
        destroyOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          recordId: companyId,
        }),
      );
    }
  });

  it('shows restricted fields to every Account Owner and masks them for other members', async () => {
    expect(
      await findCompanyAs({ token: jonyToken, companyId: companyWithOwnersId }),
    ).toMatchObject({
      annualRevenue: { amountMicros: 5_000_000 },
      employees: 42,
    });
    expect(
      await findCompanyAs({ token: timToken, companyId: companyWithOwnersId }),
    ).toMatchObject({
      annualRevenue: { amountMicros: 5_000_000 },
      employees: 42,
    });
    expect(
      await findCompanyAs({ token: philToken, companyId: companyWithOwnersId }),
    ).toMatchObject({
      annualRevenue: null,
      employees: null,
    });
  });

  it('filters companies by any Account Owner and lets an admin add or remove owners', async () => {
    expect(await findCompaniesByOwner(JONY)).toEqual([companyWithOwnersId]);
    expect(await findCompaniesByOwner(TIM)).toEqual(
      [companyWithOwnersId, otherCompanyId].sort(),
    );

    await createRecordOwner({
      objectMetadataSingularName: 'company',
      recordId: companyWithOwnersId,
      workspaceMemberId: PHIL,
      position: 2,
    });

    expect(await findCompaniesByOwner(PHIL)).toEqual([companyWithOwnersId]);
    expect(
      await findCompanyAs({ token: philToken, companyId: companyWithOwnersId }),
    ).toMatchObject({
      annualRevenue: { amountMicros: 5_000_000 },
      employees: 42,
    });

    const timRecordOwner = await findRecordOwnerRow({
      companyId: companyWithOwnersId,
      workspaceMemberId: TIM,
    });

    jestExpectToBeDefined(timRecordOwner);

    const deleteResponse = await makeGraphqlApiRequest(
      deleteOneOperationFactory({
        objectMetadataSingularName: 'recordOwner',
        gqlFields: 'id',
        recordId: timRecordOwner.id,
      }),
    );

    expect(deleteResponse.body.errors).toBeUndefined();
    expect(
      await findCompanyAs({ token: timToken, companyId: companyWithOwnersId }),
    ).toMatchObject({
      annualRevenue: null,
      employees: null,
    });
    expect(await findCompaniesByOwner(TIM)).toEqual([otherCompanyId]);
  });

  it('restricts visibility to Account Owners and revokes it immediately when an owner is removed', async () => {
    await revokeObjectRecordsPermissions({
      roleId,
      objectMetadataId: companyObjectMetadataId,
    });

    await upsertRowLevelPermissionRules({
      expectToFail: false,
      input: {
        roleId,
        objectMetadataId: companyObjectMetadataId,
        rules: [
          {
            canReadRecords: true,
            predicates: [
              {
                id: randomUUID(),
                relationFieldMetadataId: accountOwnerFieldMetadataId,
                fieldMetadataId: recordOwnerWorkspaceMemberFieldMetadataId,
                workspaceMemberFieldMetadataId:
                  workspaceMemberIdFieldMetadataId,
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

    await waitForDeferredWorkspaceOperationsOrThrow();
    await waitForAllJobsToFinish();

    expect(await findVisibleCompanyIdsAs({ token: jonyToken })).toEqual([
      companyWithOwnersId,
    ]);
    expect(await findVisibleCompanyIdsAs({ token: philToken })).toEqual([
      companyWithOwnersId,
    ]);
    expect(await findVisibleCompanyIdsAs({ token: timToken })).toEqual([
      otherCompanyId,
    ]);

    const philRecordOwner = await findRecordOwnerRow({
      companyId: companyWithOwnersId,
      workspaceMemberId: PHIL,
    });

    jestExpectToBeDefined(philRecordOwner);

    const deleteResponse = await makeGraphqlApiRequest(
      deleteOneOperationFactory({
        objectMetadataSingularName: 'recordOwner',
        gqlFields: 'id',
        recordId: philRecordOwner.id,
      }),
    );

    expect(deleteResponse.body.errors).toBeUndefined();
    expect(await findVisibleCompanyIdsAs({ token: philToken })).toEqual([]);
    expect(await findVisibleCompanyIdsAs({ token: jonyToken })).toEqual([
      companyWithOwnersId,
    ]);
  });

  it('shows owner restricted fields to inherited Account Owners', async () => {
    await global.testDataSource.query(
      `DELETE FROM "${schemaName}"."recordOwner" WHERE "targetCompanyId" = $1 AND "workspaceMemberId" <> $2`,
      [companyWithOwnersId, JONY],
    );

    const findPersonAs = async (token: string) => {
      const response = await makeGraphqlApiRequest(
        findOneOperationFactory({
          objectMetadataSingularName: 'person',
          gqlFields: PERSON_GQL_FIELDS,
          filter: { id: { eq: inheritedPersonId } },
        }),
        token,
      );

      expect(response.body.errors).toBeUndefined();

      return response.body.data.person as {
        emails: { primaryEmail: string } | null;
      };
    };

    expect((await findPersonAs(jonyToken)).emails?.primaryEmail).toBe(
      'inherited@example.com',
    );
    expect((await findPersonAs(timToken)).emails).toBeNull();
    expect((await findPersonAs(philToken)).emails).toBeNull();
  });

  it('denies a read-only member creating owner junction rows', async () => {
    const response = await createRecordOwner({
      objectMetadataSingularName: 'company',
      recordId: otherCompanyId,
      workspaceMemberId: JONY,
      token: philToken,
      expectToFail: true,
    });

    expect(response.body.errors?.[0]?.extensions?.code).toBe('FORBIDDEN');
  });
});

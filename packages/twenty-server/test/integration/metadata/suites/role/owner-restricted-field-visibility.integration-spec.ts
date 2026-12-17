import { makeRestApiRequest } from 'test/integration/rest/utils/make-rest-api-request.util';
import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { deleteOneOperationFactory } from 'test/integration/graphql/utils/delete-one-operation-factory.util';
import { findManyOperationFactory } from 'test/integration/graphql/utils/find-many-operation-factory.util';
import { findOneOperationFactory } from 'test/integration/graphql/utils/find-one-operation-factory.util';
import { groupByOperationFactory } from 'test/integration/graphql/utils/group-by-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { makeGraphqlApiRequestWithMemberRole } from 'test/integration/graphql/utils/make-graphql-api-request-with-member-role.util';
import { updateOneOperationFactory } from 'test/integration/graphql/utils/update-one-operation-factory.util';
import { findManyFieldsMetadata } from 'test/integration/metadata/suites/field-metadata/utils/find-many-fields-metadata.util';
import { upsertFieldPermissions } from 'test/integration/metadata/suites/field-permission/utils/upsert-field-permissions.util';
import { findManyObjectMetadata } from 'test/integration/metadata/suites/object-metadata/utils/find-many-object-metadata.util';
import { upsertObjectPermissions } from 'test/integration/metadata/suites/object-permission/utils/upsert-object-permissions.util';
import { createOneRole } from 'test/integration/metadata/suites/role/utils/create-one-role.util';
import { deleteOneRole } from 'test/integration/metadata/suites/role/utils/delete-one-role.util';
import { findRoles } from 'test/integration/metadata/suites/role/utils/find-roles.util';
import { updateWorkspaceMemberRole } from 'test/integration/metadata/suites/role/utils/update-workspace-member-role.util';
import { makeMetadataApiRequest } from 'test/integration/metadata/suites/utils/make-metadata-api-request.util';
import { getCoreRepository } from 'test/integration/utils/get-core-repository.util';
import { jestExpectToBeDefined } from 'test/utils/jest-expect-to-be-defined.util.test';

import gql from 'graphql-tag';
import { In } from 'typeorm';
import { ErrorCode } from 'src/engine/core-modules/graphql/utils/graphql-errors.util';
import { RecordSupporterEntity } from 'src/engine/core-modules/record-ownership/record-supporter.entity';
import { SEED_APPLE_WORKSPACE_ID } from 'src/engine/workspace-manager/dev-seeder/core/constants/seeder-workspaces.constant';
import { WORKSPACE_MEMBER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/data/constants/workspace-member-data-seeds.constant';

const { JONY, TIM } = WORKSPACE_MEMBER_DATA_SEED_IDS;

// annualRevenue is restricted to the owner, employees to the owner and supporters
const COMPANY_GQL_FIELDS = `
  id
  name
  annualRevenue {
    amountMicros
  }
  employees
`;

describe('owner-restricted field visibility', () => {
  let originalMemberRoleId: string;
  let roleId: string;
  let companyObjectMetadataId: string;
  let annualRevenueFieldMetadataId: string;
  let employeesFieldMetadataId: string;
  let accountOwnerFieldMetadataId: string;
  let companyNameFieldMetadataId: string;
  const companyIds: string[] = [];

  const createCompany = async ({
    asJony,
    name,
    amountMicros,
    ownerWorkspaceMemberId,
  }: {
    asJony: boolean;
    name: string;
    amountMicros: number;
    ownerWorkspaceMemberId?: string;
  }) => {
    const response = asJony
      ? await makeGraphqlApiRequestWithMemberRole(
          createOneOperationFactory({
            objectMetadataSingularName: 'company',
            gqlFields: 'id',
            data: {
              name,
              employees: 42,
              annualRevenue: { amountMicros, currencyCode: 'USD' },
              ...(ownerWorkspaceMemberId
                ? { accountOwnerId: ownerWorkspaceMemberId }
                : {}),
            },
          }),
        )
      : await makeGraphqlApiRequest(
          createOneOperationFactory({
            objectMetadataSingularName: 'company',
            gqlFields: 'id',
            data: {
              name,
              employees: 42,
              annualRevenue: { amountMicros, currencyCode: 'USD' },
              ...(ownerWorkspaceMemberId
                ? { accountOwnerId: ownerWorkspaceMemberId }
                : {}),
            },
          }),
        );

    expect(response.body.errors).toBeUndefined();

    const companyId = response.body.data.createCompany.id as string;

    companyIds.push(companyId);

    return companyId;
  };

  const findCompanyAsJony = async (companyId: string) => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      findOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: COMPANY_GQL_FIELDS,
        filter: { id: { eq: companyId } },
      }),
    );

    expect(response.body.errors).toBeUndefined();

    return response.body.data.company as {
      annualRevenue: { amountMicros: number } | null;
      employees: number | null;
    };
  };

  const updateCompanyAsJony = async ({
    companyId,
    data,
  }: {
    companyId: string;
    data: Record<string, unknown>;
  }) =>
    makeGraphqlApiRequestWithMemberRole(
      updateOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: 'id',
        recordId: companyId,
        data,
      }),
    );

  const setRecordSupporters = async ({
    companyId,
    workspaceMemberIds,
    token,
  }: {
    companyId: string;
    workspaceMemberIds: string[];
    token?: string;
  }) =>
    makeMetadataApiRequest(
      {
        query: gql`
          mutation SetRecordSupporters(
            $objectMetadataId: UUID!
            $recordId: UUID!
            $workspaceMemberIds: [UUID!]!
          ) {
            setRecordSupporters(
              objectMetadataId: $objectMetadataId
              recordId: $recordId
              workspaceMemberIds: $workspaceMemberIds
            ) {
              workspaceMemberIds
              canSet
            }
          }
        `,
        variables: {
          objectMetadataId: companyObjectMetadataId,
          recordId: companyId,
          workspaceMemberIds,
        },
      },
      token,
    );

  const findRecordSupporters = async ({
    companyId,
    token,
  }: {
    companyId: string;
    token?: string;
  }) =>
    makeMetadataApiRequest(
      {
        query: gql`
          query RecordSupporters($objectMetadataId: UUID!, $recordId: UUID!) {
            recordSupporters(
              objectMetadataId: $objectMetadataId
              recordId: $recordId
            ) {
              workspaceMemberIds
              canSet
            }
          }
        `,
        variables: {
          objectMetadataId: companyObjectMetadataId,
          recordId: companyId,
        },
      },
      token,
    );

  const setFieldRestrictions = async ({
    restrictFieldValueToOwner,
    restrictFieldValueToOwnerAndSupporter,
  }: {
    restrictFieldValueToOwner: boolean | null;
    restrictFieldValueToOwnerAndSupporter: boolean | null;
  }) =>
    upsertFieldPermissions({
      expectToFail: false,
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: annualRevenueFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner,
            restrictFieldValueToOwnerAndSupporter: null,
          },
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: employeesFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner: null,
            restrictFieldValueToOwnerAndSupporter,
          },
        ],
      },
    });

  beforeAll(async () => {
    const { objects } = await findManyObjectMetadata({
      expectToFail: false,
      input: { filter: {}, paging: { first: 1000 } },
      gqlFields: 'id nameSingular',
    });

    const companyId = objects.find(
      (object) => object.nameSingular === 'company',
    )?.id;
    jestExpectToBeDefined(companyId);
    companyObjectMetadataId = companyId;

    const { fields } = await findManyFieldsMetadata({
      expectToFail: false,
      input: {
        filter: { objectMetadataId: { eq: companyObjectMetadataId } },
        paging: { first: 1000 },
      },
      gqlFields: 'id name',
    });

    const findFieldId = (fieldName: string) => {
      const fieldId = fields?.find(
        (field: { node: { name: string; id: string } }) =>
          field.node.name === fieldName,
      )?.node.id;

      jestExpectToBeDefined(fieldId);

      return fieldId;
    };

    annualRevenueFieldMetadataId = findFieldId('annualRevenue');
    employeesFieldMetadataId = findFieldId('employees');
    accountOwnerFieldMetadataId = findFieldId('accountOwner');
    companyNameFieldMetadataId = findFieldId('name');

    const { data: rolesData } = await findRoles({ gqlFields: 'id label' });
    const memberRoleId = rolesData?.getRoles.find(
      (role) => role.label === 'Member',
    )?.id;
    jestExpectToBeDefined(memberRoleId);
    originalMemberRoleId = memberRoleId;

    const { data: roleData } = await createOneRole({
      expectToFail: false,
      input: {
        label: 'Owner restricted field role',
        description: 'Owner restricted field role',
        icon: 'IconSettings',
        canUpdateAllSettings: false,
        canAccessAllTools: false,
        canAccessAllAgentChatChannels: false,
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

    await upsertObjectPermissions({
      expectToFail: false,
      input: {
        roleId,
        objectPermissions: [
          {
            objectMetadataId: companyObjectMetadataId,
            canReadObjectRecords: true,
            canUpdateObjectRecords: true,
            canSoftDeleteObjectRecords: false,
            canDestroyObjectRecords: false,
          },
        ],
      },
    });

    await setFieldRestrictions({
      restrictFieldValueToOwner: true,
      restrictFieldValueToOwnerAndSupporter: true,
    });

    await updateWorkspaceMemberRole({
      input: { roleId, workspaceMemberId: JONY },
      gqlFields: 'id',
    });
  });

  afterAll(async () => {
    // The rows outlive their soft deleted records and would leak into other suites
    await getCoreRepository(RecordSupporterEntity).delete({
      workspaceId: SEED_APPLE_WORKSPACE_ID,
      recordId: In(companyIds),
    });

    for (const companyId of companyIds) {
      await makeGraphqlApiRequest(
        deleteOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          recordId: companyId,
        }),
      );
    }

    await updateWorkspaceMemberRole({
      input: {
        roleId: originalMemberRoleId,
        workspaceMemberId: JONY,
      },
      gqlFields: 'id',
    });

    if (roleId) {
      await deleteOneRole({
        expectToFail: false,
        input: { idToDelete: roleId },
      });
    }
  });

  it('hides both fields on a record created by another member without owner', async () => {
    const companyId = await createCompany({
      asJony: false,
      name: 'Owner restriction Jane company',
      amountMicros: 100,
    });

    expect(await findCompanyAsJony(companyId)).toMatchObject({
      annualRevenue: null,
      employees: null,
    });
  });

  it('shows both fields on a record created by the member when nobody owns it', async () => {
    const companyId = await createCompany({
      asJony: true,
      name: 'Owner restriction Jony company',
      amountMicros: 200,
    });

    expect(await findCompanyAsJony(companyId)).toMatchObject({
      annualRevenue: { amountMicros: 200 },
      employees: 42,
    });
  });

  it('shows both fields on a record owned by the member and created by another member', async () => {
    const companyId = await createCompany({
      asJony: false,
      name: 'Owner restriction company owned by Jony',
      amountMicros: 300,
      ownerWorkspaceMemberId: JONY,
    });

    expect(await findCompanyAsJony(companyId)).toMatchObject({
      annualRevenue: { amountMicros: 300 },
      employees: 42,
    });
  });

  it('hides both fields on a record created by the member but owned by another member', async () => {
    const companyId = await createCompany({
      asJony: true,
      name: 'Owner restriction company owned by Tim',
      amountMicros: 400,
      ownerWorkspaceMemberId: TIM,
    });

    expect(await findCompanyAsJony(companyId)).toMatchObject({
      annualRevenue: null,
      employees: null,
    });
  });

  describe('supporters', () => {
    let janesCompanyId: string;

    beforeAll(async () => {
      janesCompanyId = await createCompany({
        asJony: false,
        name: 'Owner restriction supported company',
        amountMicros: 500,
      });
    });

    it('tells who may set the supporters of a record', async () => {
      const [janeResponse, jonyResponse] = await Promise.all([
        findRecordSupporters({ companyId: janesCompanyId }),
        findRecordSupporters({
          companyId: janesCompanyId,
          token: APPLE_JONY_MEMBER_ACCESS_TOKEN,
        }),
      ]);

      expect(janeResponse.body.errors).toBeUndefined();
      expect(janeResponse.body.data.recordSupporters).toEqual({
        workspaceMemberIds: [],
        canSet: true,
      });
      expect(jonyResponse.body.data.recordSupporters).toEqual({
        workspaceMemberIds: [],
        canSet: false,
      });
    });

    it('refuses that a member who is neither owner nor admin sets supporters', async () => {
      const response = await setRecordSupporters({
        companyId: janesCompanyId,
        workspaceMemberIds: [JONY],
        token: APPLE_JONY_MEMBER_ACCESS_TOKEN,
      });

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].extensions.code).toBe(ErrorCode.FORBIDDEN);
    });

    it('shows the owner and supporter field once the member is a supporter', async () => {
      const response = await setRecordSupporters({
        companyId: janesCompanyId,
        workspaceMemberIds: [JONY],
      });

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.setRecordSupporters.workspaceMemberIds).toEqual(
        [JONY],
      );

      expect(await findCompanyAsJony(janesCompanyId)).toMatchObject({
        annualRevenue: null,
        employees: 42,
      });
    });

    it('lets a supporter update the owner and supporter field but not the owner field', async () => {
      const industryResponse = await updateCompanyAsJony({
        companyId: janesCompanyId,
        data: { employees: 77 },
      });
      const annualRevenueResponse = await updateCompanyAsJony({
        companyId: janesCompanyId,
        data: { annualRevenue: { amountMicros: 999, currencyCode: 'USD' } },
      });

      expect(industryResponse.body.errors).toBeUndefined();
      expect(annualRevenueResponse.body.errors).toBeDefined();
      expect(annualRevenueResponse.body.errors[0].message).toContain(
        'cannot be updated on a record owned by another user',
      );
    });

    it('hides the owner and supporter field again once the member is no supporter anymore', async () => {
      const response = await setRecordSupporters({
        companyId: janesCompanyId,
        workspaceMemberIds: [],
      });

      expect(response.body.errors).toBeUndefined();

      expect(await findCompanyAsJony(janesCompanyId)).toMatchObject({
        annualRevenue: null,
        employees: null,
      });
    });

    it('refuses that a member who is neither owner nor supporter updates the owner and supporter field', async () => {
      const response = await updateCompanyAsJony({
        companyId: janesCompanyId,
        data: { employees: 77 },
      });

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain(
        'neither owner nor supporter',
      );
    });

    it('lets a workspace admin set the supporters of a record they do not own', async () => {
      const jonyCompanyId = await createCompany({
        asJony: true,
        name: 'Owner restriction company supported by admin',
        amountMicros: 600,
      });
      const response = await setRecordSupporters({
        companyId: jonyCompanyId,
        workspaceMemberIds: [TIM],
      });

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.setRecordSupporters.workspaceMemberIds).toEqual(
        [TIM],
      );
    });
  });

  it('hides the fields over REST without exposing the injected owner column', async () => {
    const companyId = await createCompany({
      asJony: false,
      name: 'Owner restriction REST company',
      amountMicros: 700,
    });
    const response = await makeRestApiRequest({
      method: 'get',
      path: `/companies/${companyId}?fields=id,annualRevenue,employees`,
      bearer: APPLE_JONY_MEMBER_ACCESS_TOKEN,
    });

    expect(response.body.data.company.annualRevenue).toBeNull();
    expect(response.body.data.company.employees).toBeNull();
    expect(response.body.data.company.accountOwnerId).toBeUndefined();
  });

  it('rejects ordering on the owner and supporter field', async () => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      findManyOperationFactory({
        objectMetadataSingularName: 'company',
        objectMetadataPluralName: 'companies',
        gqlFields: 'edges { node { id } }',
        orderBy: [{ employees: 'AscNullsFirst' }],
      }),
    );

    expect(response.body.errors).toBeDefined();
    expect(response.body.errors[0].extensions.code).toBe(ErrorCode.FORBIDDEN);
  });

  it('rejects grouping on the owner field', async () => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      groupByOperationFactory({
        objectMetadataSingularName: 'company',
        objectMetadataPluralName: 'companies',
        groupBy: [{ annualRevenue: { amountMicros: true } }],
      }),
    );

    expect(response.body.errors).toBeDefined();
    expect(response.body.errors[0].extensions.code).toBe(ErrorCode.FORBIDDEN);
  });

  it('rejects restricting the label identifier to its owner and supporters', async () => {
    const { errors } = await upsertFieldPermissions({
      expectToFail: true,
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: companyNameFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwnerAndSupporter: true,
          },
        ],
      },
    });

    expect(errors).toBeDefined();
    expect(errors?.[0].message).toContain('label identifier');
  });

  it('rejects restricting a field by both options at once', async () => {
    const { errors } = await upsertFieldPermissions({
      expectToFail: true,
      input: {
        roleId,
        fieldPermissions: [
          {
            objectMetadataId: companyObjectMetadataId,
            fieldMetadataId: employeesFieldMetadataId,
            canReadFieldValue: null,
            canUpdateFieldValue: null,
            restrictFieldValueToOwner: true,
            restrictFieldValueToOwnerAndSupporter: true,
          },
        ],
      },
    });

    expect(errors).toBeDefined();
    expect(errors?.[0].message).toContain(
      'restricted to the record owner and to the record owner and supporters at the same time',
    );
  });

  it('exposes the owner field candidates and the stored choice', async () => {
    const query = gql`
      query RecordOwnerField($objectMetadataId: UUID!) {
        recordOwnerField(objectMetadataId: $objectMetadataId) {
          objectMetadataId
          ownerFieldMetadataId
          isCustomized
          candidateFieldMetadataIds
        }
      }
    `;
    const mutation = gql`
      mutation SetRecordOwnerField($input: SetRecordOwnerFieldInput!) {
        setRecordOwnerField(input: $input) {
          ownerFieldMetadataId
          isCustomized
        }
      }
    `;
    const initialResponse = await makeMetadataApiRequest({
      query,
      variables: { objectMetadataId: companyObjectMetadataId },
    });

    expect(initialResponse.body.errors).toBeUndefined();
    expect(initialResponse.body.data.recordOwnerField).toMatchObject({
      ownerFieldMetadataId: accountOwnerFieldMetadataId,
      isCustomized: false,
    });
    expect(
      initialResponse.body.data.recordOwnerField.candidateFieldMetadataIds,
    ).toContain(accountOwnerFieldMetadataId);

    const notUsableResponse = await makeMetadataApiRequest({
      query: mutation,
      variables: {
        input: {
          objectMetadataId: companyObjectMetadataId,
          ownerFieldMetadataId: companyNameFieldMetadataId,
        },
      },
    });

    expect(notUsableResponse.body.errors).toBeDefined();
    expect(notUsableResponse.body.errors[0].message).toContain(
      'relation to a single workspace member',
    );

    const storedResponse = await makeMetadataApiRequest({
      query: mutation,
      variables: {
        input: {
          objectMetadataId: companyObjectMetadataId,
          ownerFieldMetadataId: accountOwnerFieldMetadataId,
        },
      },
    });

    expect(storedResponse.body.errors).toBeUndefined();
    expect(storedResponse.body.data.setRecordOwnerField.isCustomized).toBe(
      true,
    );

    const choicesResponse = await makeMetadataApiRequest(
      {
        query: gql`
          query RecordOwnerFieldChoices {
            recordOwnerFieldChoices {
              objectMetadataId
              fieldMetadataId
            }
          }
        `,
      },
      APPLE_JONY_MEMBER_ACCESS_TOKEN,
    );

    expect(choicesResponse.body.errors).toBeUndefined();
    expect(choicesResponse.body.data.recordOwnerFieldChoices).toEqual([
      {
        objectMetadataId: companyObjectMetadataId,
        fieldMetadataId: accountOwnerFieldMetadataId,
      },
    ]);

    const resetResponse = await makeMetadataApiRequest({
      query: mutation,
      variables: {
        input: {
          objectMetadataId: companyObjectMetadataId,
          ownerFieldMetadataId: null,
        },
      },
    });

    expect(resetResponse.body.errors).toBeUndefined();
    expect(resetResponse.body.data.setRecordOwnerField.isCustomized).toBe(
      false,
    );
  });

  it('returns the values again once the restrictions are cleared', async () => {
    const companyId = await createCompany({
      asJony: false,
      name: 'Owner restriction unrestricted company',
      amountMicros: 800,
    });

    await setFieldRestrictions({
      restrictFieldValueToOwner: null,
      restrictFieldValueToOwnerAndSupporter: null,
    });

    expect(await findCompanyAsJony(companyId)).toMatchObject({
      annualRevenue: { amountMicros: 800 },
      employees: 42,
    });

    await setFieldRestrictions({
      restrictFieldValueToOwner: true,
      restrictFieldValueToOwnerAndSupporter: true,
    });
  });
});

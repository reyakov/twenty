import gql from 'graphql-tag';
import { print } from 'graphql';
import request from 'supertest';

import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { deleteOneOperationFactory } from 'test/integration/graphql/utils/delete-one-operation-factory.util';
import { findManyOperationFactory } from 'test/integration/graphql/utils/find-many-operation-factory.util';
import { generateApiKeyToken } from 'test/integration/graphql/utils/generate-api-key-token.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';
import { makeGraphqlApiRequestWithApiKey } from 'test/integration/graphql/utils/make-graphql-api-request-with-api-key.util';
import { makeGraphqlApiRequestWithMemberRole } from 'test/integration/graphql/utils/make-graphql-api-request-with-member-role.util';
import { updateOneOperationFactory } from 'test/integration/graphql/utils/update-one-operation-factory.util';
import { makeMetadataApiRequest } from 'test/integration/metadata/suites/utils/make-metadata-api-request.util';
import { createOneRole } from 'test/integration/metadata/suites/role/utils/create-one-role.util';
import { deleteOneRole } from 'test/integration/metadata/suites/role/utils/delete-one-role.util';
import { findRoles } from 'test/integration/metadata/suites/role/utils/find-roles.util';
import { updateOneRole } from 'test/integration/metadata/suites/role/utils/update-one-role.util';
import { updateWorkspaceMemberRole } from 'test/integration/metadata/suites/role/utils/update-workspace-member-role.util';
import { jestExpectToBeDefined } from 'test/utils/jest-expect-to-be-defined.util.test';

import { ErrorCode } from 'src/engine/core-modules/graphql/utils/graphql-errors.util';
import { WORKSPACE_MEMBER_DATA_SEED_IDS } from 'src/engine/workspace-manager/dev-seeder/data/constants/workspace-member-data-seeds.constant';

const NAME_MARKER = 'Group visibility';

const COMPANY_NAMES = {
  api: `${NAME_MARKER} Api company`,
  jony: `${NAME_MARKER} Jony company`,
  shared: `${NAME_MARKER} Shared company`,
};

const PERSON_NAMES = {
  api: `${NAME_MARKER} Api person`,
  shared: `${NAME_MARKER} Shared person`,
};

const GROUP_MEMBERS = [
  WORKSPACE_MEMBER_DATA_SEED_IDS.JANE,
  WORKSPACE_MEMBER_DATA_SEED_IDS.JONY,
];

const CREATE_WORKSPACE_MEMBER_GROUP = gql`
  mutation CreateWorkspaceMemberGroup(
    $input: CreateWorkspaceMemberGroupInput!
  ) {
    createWorkspaceMemberGroup(input: $input) {
      id
      name
      workspaceMemberIds
    }
  }
`;

const UPDATE_WORKSPACE_MEMBER_GROUP = gql`
  mutation UpdateWorkspaceMemberGroup(
    $input: UpdateWorkspaceMemberGroupInput!
  ) {
    updateWorkspaceMemberGroup(input: $input) {
      id
      name
      workspaceMemberIds
    }
  }
`;

const DELETE_WORKSPACE_MEMBER_GROUP = gql`
  mutation DeleteWorkspaceMemberGroup($workspaceMemberGroupId: UUID!) {
    deleteWorkspaceMemberGroup(workspaceMemberGroupId: $workspaceMemberGroupId)
  }
`;

const GET_WORKSPACE_MEMBER_GROUPS = gql`
  query GetWorkspaceMemberGroups {
    workspaceMemberGroups {
      id
      name
      workspaceMemberIds
    }
  }
`;

const CREATE_API_KEY = gql`
  mutation CreateApiKey($input: CreateApiKeyInput!) {
    createApiKey(input: $input) {
      id
    }
  }
`;

const REVOKE_API_KEY = gql`
  mutation RevokeApiKey($input: RevokeApiKeyInput!) {
    revokeApiKey(input: $input) {
      id
    }
  }
`;

const LIST_COMPANIES = gql`
  query MemberGroupCompanies($filter: CompanyFilterInput!) {
    companies(filter: $filter) {
      edges {
        node {
          id
          name
        }
      }
      totalCount
    }
  }
`;

type GraphqlOperation = {
  query: Parameters<typeof print>[0];
  variables?: Record<string, unknown>;
};

type CompanyListBody = {
  errors?: { message: string; extensions: { code: string } }[];
  data: {
    companies: {
      edges: { node: { id: string; name: string } }[];
      totalCount: number;
    };
  };
};

const makeGraphqlApiRequestWithToken = (
  graphqlOperation: GraphqlOperation,
  token: string,
) => {
  const client = request(`http://localhost:${APP_PORT}`);

  return client
    .post('/graphql')
    .set('Authorization', `Bearer ${token}`)
    .send({
      query: print(graphqlOperation.query),
      variables: graphqlOperation.variables || {},
    });
};

const COMPANY_FILTER = { name: { in: Object.values(COMPANY_NAMES) } };

describe('member group record visibility', () => {
  let originalJonyRoleId: string;
  let groupOnlyRoleId: string;
  let workspaceMemberGroupId: string;
  let apiKeyId: string | undefined;
  let companyIdByName: Record<string, string> = {};
  let personIdByName: Record<string, string> = {};

  const createCompany = async ({
    name,
    as,
  }: {
    name: string;
    as: 'admin' | 'member' | 'apiKey';
  }) => {
    const operation = createOneOperationFactory({
      objectMetadataSingularName: 'company',
      gqlFields: 'id name',
      data: { name },
    });
    const response =
      as === 'member'
        ? await makeGraphqlApiRequestWithMemberRole(operation)
        : as === 'apiKey'
          ? await makeGraphqlApiRequestWithApiKey(operation)
          : await makeGraphqlApiRequest(operation);

    expect(response.body.errors).toBeUndefined();

    return response.body.data.createCompany.id as string;
  };

  const createPerson = async ({
    name,
    as,
  }: {
    name: string;
    as: 'admin' | 'apiKey';
  }) => {
    const operation = createOneOperationFactory({
      objectMetadataSingularName: 'person',
      gqlFields: 'id',
      data: { name: { firstName: name } },
    });
    const response =
      as === 'apiKey'
        ? await makeGraphqlApiRequestWithApiKey(operation)
        : await makeGraphqlApiRequest(operation);

    expect(response.body.errors).toBeUndefined();

    return response.body.data.createPerson.id as string;
  };

  const listCompanies = async (
    sendRequest: (
      graphqlOperation: GraphqlOperation,
    ) => PromiseLike<{ body: CompanyListBody }>,
  ) => {
    const response = await sendRequest({
      query: LIST_COMPANIES,
      variables: { filter: COMPANY_FILTER },
    });

    expect(response.body.errors).toBeUndefined();

    const { edges, totalCount } = response.body.data.companies;

    return {
      names: edges.map(({ node }) => node.name).sort(),
      totalCount,
    };
  };

  const listCompaniesAsMember = () =>
    listCompanies(makeGraphqlApiRequestWithMemberRole);

  beforeAll(async () => {
    const { data: rolesData } = await findRoles({ gqlFields: 'id label' });
    const memberRoleId = rolesData?.getRoles.find(
      (role) => role.label === 'Member',
    )?.id;

    jestExpectToBeDefined(memberRoleId);
    originalJonyRoleId = memberRoleId;

    const { data: roleData, errors: roleErrors } = await createOneRole({
      expectToFail: false,
      input: {
        label: 'Group only role',
        description: 'Group only role',
        icon: 'IconUsersGroup',
        canUpdateAllSettings: false,
        canAccessAllTools: false,
        canAccessAllAgentChatChannels: false,
        canReadAllObjectRecords: true,
        canUpdateAllObjectRecords: true,
        canSoftDeleteAllObjectRecords: false,
        canDestroyAllObjectRecords: false,
        canBeAssignedToUsers: true,
        canBeAssignedToAgents: false,
        canBeAssignedToApiKeys: true,
        restrictRecordsToGroup: true,
      },
      gqlFields: 'id restrictRecordsToGroup',
    });

    expect(roleErrors).toBeUndefined();
    groupOnlyRoleId = roleData?.createOneRole.id;
    jestExpectToBeDefined(groupOnlyRoleId);
    expect(roleData?.createOneRole.restrictRecordsToGroup).toBe(true);

    const updateMemberRoleResponse = await updateWorkspaceMemberRole({
      input: {
        roleId: groupOnlyRoleId,
        workspaceMemberId: WORKSPACE_MEMBER_DATA_SEED_IDS.JONY,
      },
      gqlFields: 'id',
    });

    expect(updateMemberRoleResponse.errors).toBeUndefined();

    const createGroupResponse = await makeMetadataApiRequest({
      query: CREATE_WORKSPACE_MEMBER_GROUP,
      variables: {
        input: {
          name: 'Group visibility Alpha',
          workspaceMemberIds: GROUP_MEMBERS,
        },
      },
    });

    expect(createGroupResponse.body.errors).toBeUndefined();
    expect(
      createGroupResponse.body.data.createWorkspaceMemberGroup
        .workspaceMemberIds,
    ).toEqual(GROUP_MEMBERS);
    workspaceMemberGroupId =
      createGroupResponse.body.data.createWorkspaceMemberGroup.id;

    companyIdByName = {
      [COMPANY_NAMES.shared]: await createCompany({
        name: COMPANY_NAMES.shared,
        as: 'admin',
      }),
      [COMPANY_NAMES.jony]: await createCompany({
        name: COMPANY_NAMES.jony,
        as: 'member',
      }),
      [COMPANY_NAMES.api]: await createCompany({
        name: COMPANY_NAMES.api,
        as: 'apiKey',
      }),
    };
    personIdByName = {
      [PERSON_NAMES.shared]: await createPerson({
        name: PERSON_NAMES.shared,
        as: 'admin',
      }),
      [PERSON_NAMES.api]: await createPerson({
        name: PERSON_NAMES.api,
        as: 'apiKey',
      }),
    };
  });

  afterAll(async () => {
    if (apiKeyId) {
      await makeMetadataApiRequest({
        query: REVOKE_API_KEY,
        variables: { input: { id: apiKeyId } },
      });
    }

    if (workspaceMemberGroupId) {
      await makeMetadataApiRequest({
        query: DELETE_WORKSPACE_MEMBER_GROUP,
        variables: { workspaceMemberGroupId },
      });
    }

    for (const companyId of Object.values(companyIdByName)) {
      await makeGraphqlApiRequest(
        deleteOneOperationFactory({
          objectMetadataSingularName: 'company',
          gqlFields: 'id',
          recordId: companyId,
        }),
      );
    }

    for (const personId of Object.values(personIdByName)) {
      await makeGraphqlApiRequest(
        deleteOneOperationFactory({
          objectMetadataSingularName: 'person',
          gqlFields: 'id',
          recordId: personId,
        }),
      );
    }

    await updateWorkspaceMemberRole({
      input: {
        roleId: originalJonyRoleId,
        workspaceMemberId: WORKSPACE_MEMBER_DATA_SEED_IDS.JONY,
      },
      gqlFields: 'id',
    });

    if (groupOnlyRoleId) {
      await deleteOneRole({
        expectToFail: false,
        input: { idToDelete: groupOnlyRoleId },
      });
    }
  });

  it('lists the groups of the workspace with their members', async () => {
    const response = await makeMetadataApiRequest({
      query: GET_WORKSPACE_MEMBER_GROUPS,
    });

    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.workspaceMemberGroups).toEqual([
      {
        id: workspaceMemberGroupId,
        name: 'Group visibility Alpha',
        workspaceMemberIds: GROUP_MEMBERS,
      },
    ]);
  });

  it('shows a grouped member only the records created by members of their group', async () => {
    expect(await listCompaniesAsMember()).toEqual({
      names: [COMPANY_NAMES.jony, COMPANY_NAMES.shared],
      totalCount: 2,
    });
  });

  it('applies the limit to every business object', async () => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      findManyOperationFactory({
        objectMetadataSingularName: 'person',
        objectMetadataPluralName: 'people',
        gqlFields: 'id',
        filter: { name: { firstName: { in: Object.values(PERSON_NAMES) } } },
      }),
    );

    expect(response.body.errors).toBeUndefined();
    expect(
      response.body.data.people.edges.map(
        ({ node }: { node: { id: string } }) => node.id,
      ),
    ).toEqual([personIdByName[PERSON_NAMES.shared]]);
  });

  it('keeps system objects readable for a grouped member', async () => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      findManyOperationFactory({
        objectMetadataSingularName: 'workspaceMember',
        objectMetadataPluralName: 'workspaceMembers',
        gqlFields: 'id',
      }),
    );

    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.workspaceMembers.edges.length).toBeGreaterThan(1);
  });

  it('lets a grouped member update a record created by a member of their group', async () => {
    const response = await makeGraphqlApiRequestWithMemberRole(
      updateOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: 'id name',
        recordId: companyIdByName[COMPANY_NAMES.shared],
        data: { name: COMPANY_NAMES.shared },
      }),
    );

    expect(response.body.errors).toBeUndefined();
    expect(response.body.data.updateCompany.name).toBe(COMPANY_NAMES.shared);
  });

  it('rejects the update of a record created outside the group', async () => {
    const updatedName = `${NAME_MARKER} Updated by outsider`;
    const response = await makeGraphqlApiRequestWithMemberRole(
      updateOneOperationFactory({
        objectMetadataSingularName: 'company',
        gqlFields: 'id name',
        recordId: companyIdByName[COMPANY_NAMES.api],
        data: { name: updatedName },
      }),
    );

    expect(response.body.errors).toBeDefined();
    expect(response.body.errors[0].extensions.code).not.toBe(
      ErrorCode.INTERNAL_SERVER_ERROR,
    );

    const adminView = await makeGraphqlApiRequest(
      findManyOperationFactory({
        objectMetadataSingularName: 'company',
        objectMetadataPluralName: 'companies',
        gqlFields: 'name',
        filter: { id: { eq: companyIdByName[COMPANY_NAMES.api] } },
      }),
    );

    expect(adminView.body.errors).toBeUndefined();
    expect(
      adminView.body.data.companies.edges.map(
        ({ node }: { node: { name: string } }) => node.name,
      ),
    ).toEqual([COMPANY_NAMES.api]);
  });

  it('refuses every record to an API key holding the limited role', async () => {
    const createApiKeyResponse = await makeMetadataApiRequest({
      query: CREATE_API_KEY,
      variables: {
        input: {
          name: 'Group visibility API key',
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          roleId: groupOnlyRoleId,
        },
      },
    });

    expect(createApiKeyResponse.body.errors).toBeUndefined();

    apiKeyId = createApiKeyResponse.body.data?.createApiKey?.id;
    jestExpectToBeDefined(apiKeyId);

    const tokenResponse = await generateApiKeyToken({
      apiKeyId,
      accessToken: APPLE_JANE_ADMIN_ACCESS_TOKEN,
    });
    const apiKeyToken = tokenResponse.body.data?.generateApiKeyToken?.token;

    expect(tokenResponse.body.errors).toBeUndefined();
    jestExpectToBeDefined(apiKeyToken);

    const response = await makeGraphqlApiRequestWithToken(
      { query: LIST_COMPANIES, variables: { filter: COMPANY_FILTER } },
      apiKeyToken,
    );

    // A principal that cannot be in a group is refused like a role without read access
    expect(response.body.errors?.[0].extensions.code).toBe(ErrorCode.FORBIDDEN);
    expect(response.body.data?.companies).toBeNull();
  });

  it('lifts the limit when the role stops being limited to its group', async () => {
    const updateRoleResponse = await updateOneRole({
      expectToFail: false,
      input: {
        idToUpdate: groupOnlyRoleId,
        updatePayload: { restrictRecordsToGroup: null },
      },
      gqlFields: 'id restrictRecordsToGroup',
    });

    expect(updateRoleResponse.errors).toBeUndefined();
    expect(
      updateRoleResponse.data?.updateOneRole.restrictRecordsToGroup,
    ).toBeNull();
    expect(await listCompaniesAsMember()).toEqual({
      names: [COMPANY_NAMES.api, COMPANY_NAMES.jony, COMPANY_NAMES.shared],
      totalCount: 3,
    });

    await updateOneRole({
      expectToFail: false,
      input: {
        idToUpdate: groupOnlyRoleId,
        updatePayload: { restrictRecordsToGroup: true },
      },
      gqlFields: 'id restrictRecordsToGroup',
    });

    expect(await listCompaniesAsMember()).toEqual({
      names: [COMPANY_NAMES.jony, COMPANY_NAMES.shared],
      totalCount: 2,
    });
  });

  it('shows the member every record again once they leave the group', async () => {
    const updateGroupResponse = await makeMetadataApiRequest({
      query: UPDATE_WORKSPACE_MEMBER_GROUP,
      variables: {
        input: {
          workspaceMemberGroupId,
          workspaceMemberIds: [WORKSPACE_MEMBER_DATA_SEED_IDS.JANE],
        },
      },
    });

    expect(updateGroupResponse.body.errors).toBeUndefined();
    expect(
      updateGroupResponse.body.data.updateWorkspaceMemberGroup
        .workspaceMemberIds,
    ).toEqual([WORKSPACE_MEMBER_DATA_SEED_IDS.JANE]);

    expect(await listCompaniesAsMember()).toEqual({
      names: [COMPANY_NAMES.api, COMPANY_NAMES.jony, COMPANY_NAMES.shared],
      totalCount: 3,
    });
  });
});

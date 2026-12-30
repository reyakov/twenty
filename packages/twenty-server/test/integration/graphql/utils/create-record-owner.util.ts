import { capitalize } from 'twenty-shared/utils';

import { createOneOperationFactory } from 'test/integration/graphql/utils/create-one-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';

export const createRecordOwner = async ({
  objectMetadataSingularName,
  recordId,
  workspaceMemberId,
  position = 0,
  expectToFail = false,
  token,
}: {
  objectMetadataSingularName: string;
  recordId: string;
  workspaceMemberId: string;
  position?: number;
  expectToFail?: boolean;
  token?: string;
}) => {
  const response = await makeGraphqlApiRequest(
    createOneOperationFactory({
      objectMetadataSingularName: 'recordOwner',
      gqlFields: 'id',
      data: {
        workspaceMemberId,
        [`target${capitalize(objectMetadataSingularName)}Id`]: recordId,
        position,
      },
    }),
    token,
  );

  if (!expectToFail) {
    expect(response.body.errors).toBeUndefined();
  }

  return response;
};

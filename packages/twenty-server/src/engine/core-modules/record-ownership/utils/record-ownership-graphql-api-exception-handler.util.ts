import { assertUnreachable } from 'twenty-shared/utils';

import {
  NotFoundError,
  UserInputError,
} from 'src/engine/core-modules/graphql/utils/graphql-errors.util';
import {
  type RecordOwnershipException,
  RecordOwnershipExceptionCode,
} from 'src/engine/core-modules/record-ownership/record-ownership.exception';

export const recordOwnershipGraphqlApiExceptionHandler = (
  error: RecordOwnershipException,
) => {
  switch (error.code) {
    case RecordOwnershipExceptionCode.OBJECT_NOT_FOUND:
      throw new NotFoundError(error);
    case RecordOwnershipExceptionCode.OWNER_FIELD_NOT_USABLE:
    case RecordOwnershipExceptionCode.OWNER_INHERITANCE_FIELD_NOT_USABLE:
      throw new UserInputError(error);
    default: {
      return assertUnreachable(error.code);
    }
  }
};

import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export enum RecordOwnershipExceptionCode {
  OBJECT_NOT_FOUND = 'OBJECT_NOT_FOUND',
  OWNER_FIELD_NOT_USABLE = 'OWNER_FIELD_NOT_USABLE',
  OWNER_INHERITANCE_FIELD_NOT_USABLE = 'OWNER_INHERITANCE_FIELD_NOT_USABLE',
}

const getRecordOwnershipExceptionUserFriendlyMessage = (
  code: RecordOwnershipExceptionCode,
): MessageDescriptor => {
  switch (code) {
    case RecordOwnershipExceptionCode.OBJECT_NOT_FOUND:
      return msg`Object not found.`;
    case RecordOwnershipExceptionCode.OWNER_FIELD_NOT_USABLE:
      return msg`The owner field must be a record owner junction relation.`;
    case RecordOwnershipExceptionCode.OWNER_INHERITANCE_FIELD_NOT_USABLE:
      return msg`Account Owner inheritance must use a relation to another business object.`;
    default:
      return assertUnreachable(code);
  }
};

export class RecordOwnershipException extends CustomException<RecordOwnershipExceptionCode> {
  constructor(message: string, code: RecordOwnershipExceptionCode) {
    super(message, code, {
      userFriendlyMessage: getRecordOwnershipExceptionUserFriendlyMessage(code),
    });
  }
}

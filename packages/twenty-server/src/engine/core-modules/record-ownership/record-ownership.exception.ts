import { type MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import { assertUnreachable } from 'twenty-shared/utils';

import { CustomException } from 'src/utils/custom-exception';

export enum RecordOwnershipExceptionCode {
  OBJECT_NOT_FOUND = 'OBJECT_NOT_FOUND',
  RECORD_NOT_FOUND = 'RECORD_NOT_FOUND',
  WORKSPACE_MEMBER_NOT_FOUND = 'WORKSPACE_MEMBER_NOT_FOUND',
  OWNER_FIELD_NOT_USABLE = 'OWNER_FIELD_NOT_USABLE',
  SUPPORTER_INHERITANCE_FIELD_NOT_USABLE = 'SUPPORTER_INHERITANCE_FIELD_NOT_USABLE',
  NOT_ALLOWED = 'NOT_ALLOWED',
}

const getRecordOwnershipExceptionUserFriendlyMessage = (
  code: RecordOwnershipExceptionCode,
): MessageDescriptor => {
  switch (code) {
    case RecordOwnershipExceptionCode.OBJECT_NOT_FOUND:
      return msg`Object not found.`;
    case RecordOwnershipExceptionCode.RECORD_NOT_FOUND:
      return msg`Record not found.`;
    case RecordOwnershipExceptionCode.WORKSPACE_MEMBER_NOT_FOUND:
      return msg`One of the members could not be found.`;
    case RecordOwnershipExceptionCode.OWNER_FIELD_NOT_USABLE:
      return msg`The owner field must be a relation to a single workspace member.`;
    case RecordOwnershipExceptionCode.SUPPORTER_INHERITANCE_FIELD_NOT_USABLE:
      return msg`Supporter inheritance must use a relation to a single other business object.`;
    case RecordOwnershipExceptionCode.NOT_ALLOWED:
      return msg`Only the owner of the record and workspace admins can change its supporters.`;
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

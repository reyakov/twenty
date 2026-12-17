import { RECORD_OWNER_FIELD_FRAGMENT } from '@/record-ownership/graphql/queries/recordOwnerField';
import { gql } from '@apollo/client';

export const SET_RECORD_OWNER_FIELD = gql`
  ${RECORD_OWNER_FIELD_FRAGMENT}
  mutation SetRecordOwnerField($input: SetRecordOwnerFieldInput!) {
    setRecordOwnerField(input: $input) {
      ...RecordOwnerFieldFragment
    }
  }
`;

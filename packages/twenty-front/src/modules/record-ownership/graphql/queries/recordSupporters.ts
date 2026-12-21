import { gql } from '@apollo/client';

export const RECORD_SUPPORTERS_FRAGMENT = gql`
  fragment RecordSupportersFragment on RecordSupporters {
    workspaceMemberIds
    canSet
  }
`;

export const GET_RECORD_SUPPORTERS = gql`
  ${RECORD_SUPPORTERS_FRAGMENT}
  query RecordSupporters($objectMetadataId: UUID!, $recordId: UUID!) {
    recordSupporters(objectMetadataId: $objectMetadataId, recordId: $recordId) {
      ...RecordSupportersFragment
    }
  }
`;

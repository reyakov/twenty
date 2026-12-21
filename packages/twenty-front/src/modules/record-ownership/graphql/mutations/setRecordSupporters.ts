import { RECORD_SUPPORTERS_FRAGMENT } from '@/record-ownership/graphql/queries/recordSupporters';
import { gql } from '@apollo/client';

export const SET_RECORD_SUPPORTERS = gql`
  ${RECORD_SUPPORTERS_FRAGMENT}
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
      ...RecordSupportersFragment
    }
  }
`;

import { gql } from '@apollo/client';

export const SET_RECORD_SUPPORTER_INHERITANCE_PATHS = gql`
  mutation SetRecordSupporterInheritancePaths(
    $input: SetRecordSupporterInheritancePathsInput!
  ) {
    setRecordSupporterInheritancePaths(input: $input) {
      id
      targetObjectMetadataId
      relationFieldMetadataId
    }
  }
`;

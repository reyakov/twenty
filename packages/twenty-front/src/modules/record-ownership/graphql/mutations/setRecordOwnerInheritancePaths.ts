import { gql } from '@apollo/client';

export const SET_RECORD_OWNER_INHERITANCE_PATHS = gql`
  mutation SetRecordOwnerInheritancePaths(
    $input: SetRecordOwnerInheritancePathsInput!
  ) {
    setRecordOwnerInheritancePaths(input: $input) {
      id
      targetObjectMetadataId
      relationFieldMetadataId
    }
  }
`;

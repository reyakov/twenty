import { gql } from '@apollo/client';

export const GET_RECORD_SUPPORTER_INHERITANCE_PATHS = gql`
  query RecordSupporterInheritancePaths($objectMetadataId: UUID!) {
    recordSupporterInheritancePaths(objectMetadataId: $objectMetadataId) {
      id
      targetObjectMetadataId
      relationFieldMetadataId
    }
  }
`;

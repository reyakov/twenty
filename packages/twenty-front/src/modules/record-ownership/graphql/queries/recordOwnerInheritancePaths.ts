import { gql } from '@apollo/client';

export const GET_RECORD_OWNER_INHERITANCE_PATHS = gql`
  query RecordOwnerInheritancePaths($objectMetadataId: UUID!) {
    recordOwnerInheritancePaths(objectMetadataId: $objectMetadataId) {
      id
      targetObjectMetadataId
      relationFieldMetadataId
    }
  }
`;

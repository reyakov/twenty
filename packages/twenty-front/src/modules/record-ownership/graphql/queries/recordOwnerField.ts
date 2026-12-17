import { gql } from '@apollo/client';

export const RECORD_OWNER_FIELD_FRAGMENT = gql`
  fragment RecordOwnerFieldFragment on RecordOwnerField {
    objectMetadataId
    ownerFieldMetadataId
    isCustomized
    candidateFieldMetadataIds
  }
`;

export const GET_RECORD_OWNER_FIELD = gql`
  ${RECORD_OWNER_FIELD_FRAGMENT}
  query RecordOwnerField($objectMetadataId: UUID!) {
    recordOwnerField(objectMetadataId: $objectMetadataId) {
      ...RecordOwnerFieldFragment
    }
  }
`;

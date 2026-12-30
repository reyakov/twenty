import { gql } from '@apollo/client';

export const GET_RECORD_OWNER_FIELD_CHOICES = gql`
  query RecordOwnerFieldChoices {
    recordOwnerFieldChoices {
      objectMetadataId
      fieldMetadataId
    }
  }
`;

import { gql } from '@apollo/client';

export const GET_SUPPORTED_RECORD_IDS = gql`
  query SupportedRecordIds {
    supportedRecordIds {
      objectMetadataId
      recordIds
    }
  }
`;

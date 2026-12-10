import { gql } from '@apollo/client';

export const WORKSPACE_MEMBER_GROUP_FRAGMENT = gql`
  fragment WorkspaceMemberGroupFragment on WorkspaceMemberGroup {
    id
    name
    workspaceMemberIds
  }
`;

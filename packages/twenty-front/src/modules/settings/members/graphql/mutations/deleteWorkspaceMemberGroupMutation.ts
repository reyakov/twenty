import { gql } from '@apollo/client';

export const DELETE_WORKSPACE_MEMBER_GROUP = gql`
  mutation DeleteWorkspaceMemberGroup($workspaceMemberGroupId: UUID!) {
    deleteWorkspaceMemberGroup(workspaceMemberGroupId: $workspaceMemberGroupId)
  }
`;

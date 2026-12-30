import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { useRecordOwnerFieldMetadataItem } from '@/record-ownership/hooks/useRecordOwnerFieldMetadataItem';
import { getRecordOwnerWorkspaceMemberIds } from '@/record-ownership/utils/getRecordOwnerWorkspaceMemberIds';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { isNonEmptyString } from '@sniptt/guards';
import { useMemo } from 'react';

export const useRecordOwnerAccess = ({
  recordId,
  objectMetadataItem,
}: {
  recordId: string;
  objectMetadataItem: EnrichedObjectMetadataItem;
}) => {
  const recordStore = useAtomFamilyStateValue(recordStoreFamilyState, recordId);
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const ownerField = useRecordOwnerFieldMetadataItem(objectMetadataItem);

  return useMemo(() => {
    const currentWorkspaceMemberId = currentWorkspaceMember?.id;
    const ownerWorkspaceMemberIds = getRecordOwnerWorkspaceMemberIds({
      record: recordStore,
      ownerField,
    });
    const isOwner =
      isNonEmptyString(currentWorkspaceMemberId) &&
      ownerWorkspaceMemberIds.includes(currentWorkspaceMemberId);

    return { isOwner };
  }, [currentWorkspaceMember?.id, ownerField, recordStore]);
};

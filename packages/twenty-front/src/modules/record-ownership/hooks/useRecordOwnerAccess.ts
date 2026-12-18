import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { useRecordOwnerFieldMetadataItem } from '@/record-ownership/hooks/useRecordOwnerFieldMetadataItem';
import { supportedRecordKeysState } from '@/record-ownership/states/supportedRecordKeysState';
import { getRecordOwnerWorkspaceMemberId } from '@/record-ownership/utils/getRecordOwnerWorkspaceMemberId';
import { useAtomFamilyStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomFamilyStateValue';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import {
  computeSupportedRecordKey,
  isNonEmptyString,
} from 'twenty-shared/utils';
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
  const supportedRecordKeys = useAtomStateValue(supportedRecordKeysState);

  return useMemo(() => {
    const currentWorkspaceMemberId = currentWorkspaceMember?.id ?? null;
    const isOwner =
      isNonEmptyString(currentWorkspaceMemberId) &&
      getRecordOwnerWorkspaceMemberId({
        record: recordStore,
        ownerField,
      }) === currentWorkspaceMemberId;

    return {
      isOwner,
      isOwnerOrSupporter:
        isOwner ||
        supportedRecordKeys.has(
          computeSupportedRecordKey({
            objectMetadataId: objectMetadataItem.id,
            recordId,
          }),
        ),
    };
  }, [
    currentWorkspaceMember?.id,
    objectMetadataItem.id,
    ownerField,
    recordStore,
    recordId,
    supportedRecordKeys,
  ]);
};

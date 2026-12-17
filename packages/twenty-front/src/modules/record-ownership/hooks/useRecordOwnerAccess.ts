import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { useObjectMetadataItems } from '@/object-metadata/hooks/useObjectMetadataItems';
import { type EnrichedObjectMetadataItem } from '@/object-metadata/types/EnrichedObjectMetadataItem';
import { recordStoreFamilyState } from '@/object-record/record-store/states/recordStoreFamilyState';
import { recordOwnerFieldMetadataIdByObjectMetadataIdState } from '@/record-ownership/states/recordOwnerFieldMetadataIdByObjectMetadataIdState';
import { supportedRecordKeysState } from '@/record-ownership/states/supportedRecordKeysState';
import { getRecordOwnerWorkspaceMemberId } from '@/record-ownership/utils/getRecordOwnerWorkspaceMemberId';
import { resolveRecordOwnerFieldMetadataItem } from '@/record-ownership/utils/resolveRecordOwnerFieldMetadataItem';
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
  const { objectMetadataItems } = useObjectMetadataItems();
  const recordOwnerFieldMetadataIdByObjectMetadataId = useAtomStateValue(
    recordOwnerFieldMetadataIdByObjectMetadataIdState,
  );
  const supportedRecordKeys = useAtomStateValue(supportedRecordKeysState);

  return useMemo(() => {
    const currentWorkspaceMemberId = currentWorkspaceMember?.id ?? null;
    const isOwner =
      isNonEmptyString(currentWorkspaceMemberId) &&
      getRecordOwnerWorkspaceMemberId({
        record: recordStore,
        ownerField: resolveRecordOwnerFieldMetadataItem({
          objectMetadataItem,
          objectMetadataItems,
          ownerFieldMetadataIdByObjectMetadataId:
            recordOwnerFieldMetadataIdByObjectMetadataId,
        }),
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
    objectMetadataItem,
    objectMetadataItems,
    recordOwnerFieldMetadataIdByObjectMetadataId,
    recordStore,
    recordId,
    supportedRecordKeys,
  ]);
};

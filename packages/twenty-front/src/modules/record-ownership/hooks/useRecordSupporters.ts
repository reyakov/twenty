import { currentWorkspaceMemberState } from '@/auth/states/currentWorkspaceMemberState';
import { supportedRecordKeysState } from '@/record-ownership/states/supportedRecordKeysState';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { useAtomStateValue } from '@/ui/utilities/state/jotai/hooks/useAtomStateValue';
import { useMutation, useQuery } from '@apollo/client/react';
import { useLingui } from '@lingui/react/macro';
import { computeSupportedRecordKey, isDefined } from 'twenty-shared/utils';
import { useToast } from 'twenty-ui/components/feedback';
import { useState } from 'react';
import {
  RecordSupportersDocument,
  type RecordSupportersFragmentFragment,
  SetRecordSupportersDocument,
} from '~/generated-metadata/graphql';

export const useRecordSupporters = ({
  objectMetadataId,
  recordId,
}: {
  objectMetadataId: string;
  recordId: string;
}) => {
  const { t } = useLingui();
  const { enqueueToast } = useToast();
  const currentWorkspaceMember = useAtomStateValue(currentWorkspaceMemberState);
  const setSupportedRecordKeys = useSetAtomState(supportedRecordKeysState);
  // Supporters carry no id, so the normalized cache would mix the records up
  const { data, loading } = useQuery(RecordSupportersDocument, {
    variables: { objectMetadataId, recordId },
    fetchPolicy: 'no-cache',
  });
  const [setRecordSupporters, { loading: isSaving }] = useMutation(
    SetRecordSupportersDocument,
  );
  const [savedSupporters, setSavedSupporters] =
    useState<RecordSupportersFragmentFragment | null>(null);

  const supporters = savedSupporters ?? data?.recordSupporters ?? null;

  const handleSupportersChange = async (workspaceMemberIds: string[]) => {
    try {
      const { data: mutationData } = await setRecordSupporters({
        variables: { objectMetadataId, recordId, workspaceMemberIds },
      });

      if (!isDefined(mutationData?.setRecordSupporters)) {
        return;
      }

      setSavedSupporters(mutationData.setRecordSupporters);
      setSupportedRecordKeys((previousSupportedRecordKeys) => {
        const nextSupportedRecordKeys = new Set(previousSupportedRecordKeys);
        const supportedRecordKey = computeSupportedRecordKey({
          objectMetadataId,
          recordId,
        });

        if (
          isDefined(currentWorkspaceMember) &&
          workspaceMemberIds.includes(currentWorkspaceMember.id)
        ) {
          nextSupportedRecordKeys.add(supportedRecordKey);
        } else {
          nextSupportedRecordKeys.delete(supportedRecordKey);
        }

        return nextSupportedRecordKeys;
      });
    } catch (error) {
      enqueueToast({
        status: 'error',
        children:
          error instanceof Error
            ? error.message
            : t`Failed to update the supporters`,
      });
    }
  };

  return {
    supporters,
    isLoading: loading && !isDefined(supporters),
    isSaving,
    handleSupportersChange,
  };
};

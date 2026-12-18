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

type RecordSupporters = RecordSupportersFragmentFragment;

// Saves run one after another, so the server ends on the last list the member picked
const pendingSavesByRecordKey = new Map<string, Promise<unknown>>();

const saveRecordSupportersInOrder = <TResult>(
  recordKey: string,
  save: () => Promise<TResult>,
): Promise<TResult> => {
  const pendingSave = (
    pendingSavesByRecordKey.get(recordKey) ?? Promise.resolve()
  ).then(save);
  const settledSave = pendingSave
    .catch(() => undefined)
    .finally(() => {
      if (pendingSavesByRecordKey.get(recordKey) === settledSave) {
        pendingSavesByRecordKey.delete(recordKey);
      }
    });

  pendingSavesByRecordKey.set(recordKey, settledSave);

  return pendingSave;
};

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
  const [setRecordSupporters] = useMutation(SetRecordSupportersDocument);
  const [savedSupportersState, setSavedSupportersState] = useState<{
    confirmed: RecordSupporters | null;
    picked: RecordSupporters | null;
  }>({ confirmed: null, picked: null });

  const supporters =
    savedSupportersState.picked ??
    savedSupportersState.confirmed ??
    data?.recordSupporters ??
    null;

  const handleSupportersChange = (workspaceMemberIds: string[]) => {
    if (!isDefined(supporters)) {
      return;
    }

    const pickedSupporters: RecordSupporters = {
      ...supporters,
      workspaceMemberIds,
    };

    // The picker stays open, so its next choice has to start from the list just picked
    setSavedSupportersState((previous) => ({
      ...previous,
      picked: pickedSupporters,
    }));

    saveRecordSupportersInOrder(
      computeSupportedRecordKey({ objectMetadataId, recordId }),
      () =>
        setRecordSupporters({
          variables: { objectMetadataId, recordId, workspaceMemberIds },
        }),
    )
      .then(({ data: mutationData }) => {
        const confirmedSupporters = mutationData?.setRecordSupporters;

        if (!isDefined(confirmedSupporters)) {
          return;
        }

        setSavedSupportersState((previous) => ({
          confirmed: confirmedSupporters,
          // A later pick already shows its own list
          picked: previous.picked === pickedSupporters ? null : previous.picked,
        }));
        setSupportedRecordKeys((previousSupportedRecordKeys) => {
          const nextSupportedRecordKeys = new Set(previousSupportedRecordKeys);

          if (
            isDefined(currentWorkspaceMember) &&
            confirmedSupporters.workspaceMemberIds.includes(
              currentWorkspaceMember.id,
            )
          ) {
            nextSupportedRecordKeys.add(
              computeSupportedRecordKey({ objectMetadataId, recordId }),
            );
          } else {
            nextSupportedRecordKeys.delete(
              computeSupportedRecordKey({ objectMetadataId, recordId }),
            );
          }

          return nextSupportedRecordKeys;
        });
      })
      .catch((error) => {
        enqueueToast({
          status: 'error',
          children:
            error instanceof Error
              ? error.message
              : t`Failed to update the supporters`,
        });
        setSavedSupportersState((previous) => ({
          ...previous,
          picked: previous.picked === pickedSupporters ? null : previous.picked,
        }));
      });
  };

  return {
    supporters,
    isLoading: loading && !isDefined(supporters),
    handleSupportersChange,
  };
};

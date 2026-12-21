import { useIsLogged } from '@/auth/hooks/useIsLogged';
import { useIsOnAuthOrOnboardingPage } from '@/auth/hooks/useIsOnAuthOrOnboardingPage';
import { recordOwnerFieldMetadataIdByObjectMetadataIdState } from '@/record-ownership/states/recordOwnerFieldMetadataIdByObjectMetadataIdState';
import { supportedRecordKeysState } from '@/record-ownership/states/supportedRecordKeysState';
import { useSetAtomState } from '@/ui/utilities/state/jotai/hooks/useSetAtomState';
import { useQuery } from '@apollo/client/react';
import { useEffect } from 'react';
import { computeSupportedRecordKey, isDefined } from 'twenty-shared/utils';
import {
  RecordOwnerFieldChoicesDocument,
  SupportedRecordIdsDocument,
} from '~/generated-metadata/graphql';

export const RecordOwnershipInitialEffect = () => {
  const isLogged = useIsLogged();
  const isOnAuthOrOnboardingPage = useIsOnAuthOrOnboardingPage();
  const setSupportedRecordKeys = useSetAtomState(supportedRecordKeysState);
  const setRecordOwnerFieldMetadataIdByObjectMetadataId = useSetAtomState(
    recordOwnerFieldMetadataIdByObjectMetadataIdState,
  );

  const queryOptions = {
    skip: !isLogged || isOnAuthOrOnboardingPage,
  };

  const { data: supportedRecordIdsData } = useQuery(
    SupportedRecordIdsDocument,
    queryOptions,
  );
  const { data: recordOwnerFieldChoicesData } = useQuery(
    RecordOwnerFieldChoicesDocument,
    queryOptions,
  );

  useEffect(() => {
    if (!isDefined(supportedRecordIdsData?.supportedRecordIds)) {
      return;
    }

    setSupportedRecordKeys(
      new Set(
        supportedRecordIdsData.supportedRecordIds.flatMap(
          ({ objectMetadataId, recordIds }) =>
            recordIds.map((recordId) =>
              computeSupportedRecordKey({ objectMetadataId, recordId }),
            ),
        ),
      ),
    );
  }, [setSupportedRecordKeys, supportedRecordIdsData]);

  useEffect(() => {
    if (!isDefined(recordOwnerFieldChoicesData?.recordOwnerFieldChoices)) {
      return;
    }

    setRecordOwnerFieldMetadataIdByObjectMetadataId(
      Object.fromEntries(
        recordOwnerFieldChoicesData.recordOwnerFieldChoices.map(
          ({ objectMetadataId, fieldMetadataId }) => [
            objectMetadataId,
            fieldMetadataId,
          ],
        ),
      ),
    );
  }, [
    recordOwnerFieldChoicesData,
    setRecordOwnerFieldMetadataIdByObjectMetadataId,
  ]);

  return null;
};

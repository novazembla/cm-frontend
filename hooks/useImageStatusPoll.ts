import { useEffect, useState } from "react";
import type { ApiImageMetaInformation } from "~/components/ui/ApiImage";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";

import { gql, type TypedDocumentNode } from "@apollo/client";

import { useLazyQuery } from "@apollo/client/react";
import type { ImageStatusQueryData, ImageStatusQueryVars } from "~/types/api";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { ignoreAbort } from "~/services/ignoreAbort";

export const imageStatusGQL: TypedDocumentNode<
  ImageStatusQueryData,
  ImageStatusQueryVars
> = gql`
  query imageStatus($id: Int!, $claimKey: String) {
    imageStatus(id: $id, claimKey: $claimKey) {
      id
      status
      meta
    }
  }
`;

type PollingState = {
  status: undefined | ImageStatusEnum;
  meta: ApiImageMetaInformation | undefined;
};

const defaultState: PollingState = {
  status: undefined,
  meta: undefined,
};

const pollingIntervalMs = 5000;

export const useImageStatusPoll = (
  id: number | undefined,
  status: ImageStatusEnum | undefined,
  claimKey?: string
): [undefined | ImageStatusEnum, undefined | ApiImageMetaInformation] => {
  const [statusInformation, setStatusInformation] = useState(defaultState);

  const [triggerPoll, { data, loading, error }] = useLazyQuery(imageStatusGQL);

  let runPoll = true;

  const pollData = data?.imageStatus;

  if (
    !id ||
    status === ImageStatusEnum.READY ||
    status === ImageStatusEnum.ERROR ||
    (pollData &&
      (pollData?.status === ImageStatusEnum.READY ||
        pollData?.status === ImageStatusEnum.ERROR))
  )
    runPoll = false;

  // Only a network or server error ends the poll; an answer carrying GraphQL errors counts as no answer.
  if (error && !CombinedGraphQLErrors.is(error)) {
    if (statusInformation.status !== ImageStatusEnum.ERROR) {
      setStatusInformation({
        status: ImageStatusEnum.ERROR,
        meta: undefined,
      });
    }

    runPoll = false;
  } else if (!loading && pollData) {
    if (pollData?.id && pollData?.status && pollData?.status !== status) {
      if (pollData?.status !== statusInformation.status) {
        setStatusInformation({
          status: pollData?.status,
          meta: pollData?.meta ?? undefined,
        });
      }

      if (
        pollData?.status === ImageStatusEnum.READY ||
        pollData?.status === ImageStatusEnum.ERROR
      ) {
        runPoll = false;
      }
    }
  }

  useEffect(() => {
    let intervalTimeout: ReturnType<typeof setInterval>;

    if (runPoll && id)
      intervalTimeout = setInterval(() => {
        ignoreAbort(
          triggerPoll({ variables: claimKey ? { id, claimKey } : { id } })
        );
      }, pollingIntervalMs);

    return () => {
      if (intervalTimeout) {
        clearInterval(intervalTimeout);
      }
    };
  }, [runPoll, triggerPoll, id, claimKey]);

  return [statusInformation.status, statusInformation.meta];
};

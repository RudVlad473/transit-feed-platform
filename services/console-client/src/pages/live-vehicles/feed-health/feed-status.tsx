import { FEED_STATE } from "./feed-state";
import { useStaleness } from "./use-staleness";

export const FeedStatus = () => {
    const { kind, labelSeconds } = useStaleness();

    return (
        <p className="m-0">{kind === FEED_STATE.NO_DATA ? "No data yet" : `Last data ${String(labelSeconds)} s ago`}</p>
    );
};

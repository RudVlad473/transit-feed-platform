import { FEED_STATE } from "../lib/feed-state";
import { useStaleness } from "../model/use-staleness";

export const FeedStatus = () => {
    const { kind, labelSeconds } = useStaleness();

    return (
        <p className="m-0">{kind === FEED_STATE.NO_DATA ? "No data yet" : `Last data ${String(labelSeconds)} s ago`}</p>
    );
};

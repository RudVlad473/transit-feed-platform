package dev.transitfeed.console.adapter.inbound.kafka;

import dev.transitfeed.console.application.port.inbound.FollowReplayPort;
import dev.transitfeed.console.application.port.inbound.HandlePositionReportPort;
import dev.transitfeed.console.application.port.inbound.HandleStopEventPort;
import dev.transitfeed.console.application.port.inbound.ObserveStageAgePort;
import dev.transitfeed.console.application.records.StageAgeReadingRecord;
import dev.transitfeed.console.domain.enums.OriginEnum;
import dev.transitfeed.eventlog.RecordHandler;
import dev.transitfeed.events.CleanVehiclePosition;
import dev.transitfeed.events.StopEvent;
import java.time.Instant;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.record.TimestampType;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Maps one record of the Clean event log (never the raw topic) or the stop-event log and hands it on. */
public class VehicleReportHandler implements RecordHandler {

    private static final Logger LOG = LoggerFactory.getLogger(VehicleReportHandler.class);

    private final VehiclePositionMapper positionMapper = new VehiclePositionMapper();
    private final StopEventMapper stopEventMapper = new StopEventMapper();
    private final HandlePositionReportPort handlePositionReport;
    private final HandleStopEventPort handleStopEvent;
    private final ObserveStageAgePort observeStageAge;
    private final FollowReplayPort followReplay;

    public VehicleReportHandler(
            HandlePositionReportPort handlePositionReport,
            HandleStopEventPort handleStopEvent,
            ObserveStageAgePort observeStageAge,
            FollowReplayPort followReplay) {
        this.handlePositionReport = handlePositionReport;
        this.handleStopEvent = handleStopEvent;
        this.observeStageAge = observeStageAge;
        this.followReplay = followReplay;
    }

    /**
     * Maps the record by its value's type.
     *
     * <p>A live Position report is observed first, so one with no coordinates still counts as an
     * ingested report; a stop event is never observed. A record with no value or a value of another
     * type is skipped: the deserializer returns whatever the writer's schema names.
     */
    @Override
    public boolean handle(ConsumerRecord<String, ?> record, boolean isHistory) {
        Object read = record.value();
        if (read == null) {
            return false;
        }
        OriginEnum origin = isHistory ? OriginEnum.HISTORY : OriginEnum.LIVE;
        if (read instanceof CleanVehiclePosition position) {
            if (origin == OriginEnum.LIVE) {
                observe(record, position);
            }
            positionMapper.toDomain(position).ifPresent(report -> handlePositionReport.handle(report, origin));
        } else if (read instanceof StopEvent stop) {
            stopEventMapper.toDomain(stop).ifPresent(event -> handleStopEvent.handle(event, origin));
        } else {
            LOG.warn("skipping a record of another type: topic {} partition {} offset {} type {}",
                    record.topic(), record.partition(), record.offset(), read.getClass().getName());
            return false;
        }
        return true;
    }

    @Override
    public void replayStarted() {
        followReplay.replayReadWhole(false);
    }

    @Override
    public void replayFinished() {
        followReplay.replayReadWhole(true);
    }

    /** A failure of the metrics must not end the consumer thread, which would stop the live stream. */
    private void observe(ConsumerRecord<String, ?> record, CleanVehiclePosition position) {
        @Nullable Instant brokerAppendTime = record.timestampType() == TimestampType.LOG_APPEND_TIME && record.timestamp() >= 0
                ? Instant.ofEpochMilli(record.timestamp())
                : null;
        try {
            observeStageAge.observe(new StageAgeReadingRecord(position.getEventTime(), position.getIngestTime(), brokerAppendTime));
        } catch (RuntimeException failure) {
            LOG.warn("the stage age observer failed on topic {} partition {} offset {}; the record is still published",
                    record.topic(), record.partition(), record.offset(), failure);
        }
    }
}

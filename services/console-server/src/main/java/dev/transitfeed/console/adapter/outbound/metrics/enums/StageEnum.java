package dev.transitfeed.console.adapter.outbound.metrics.enums;

/** The stages whose age is observed, each named by its Prometheus {@code stage} label value. */
public enum StageEnum {
    INGEST_RECEIPT("ingest_receipt"),
    AFTER_PRODUCE("after_produce"),
    CONSOLE_RECEIPT("console_receipt"),
    INGEST_TO_CONSOLE("ingest_to_console");

    private final String label;

    StageEnum(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}

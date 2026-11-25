package dev.transitfeed.e2e;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.stream.Collectors;
import org.apache.avro.Schema;
import org.apache.avro.generic.GenericDatumReader;
import org.apache.avro.generic.GenericRecord;
import org.apache.avro.io.BinaryDecoder;
import org.apache.avro.io.DecoderFactory;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.serialization.ByteArrayDeserializer;
import org.apache.kafka.common.serialization.StringDeserializer;

/**
 * Reads a whole topic from the earliest offset with a plain consumer (string key, byte value) and
 * decodes the Confluent wire format of each value against the schema file.
 */
final class TopicReader {

    /** One record as it sits on the topic: the key, the registry id in the framing, the decoded value. */
    record Position(String key, int schemaId, GenericRecord value) {

        String text(String field) {
            Object found = value.get(field);
            return found == null ? "" : found.toString();
        }

        Object get(String field) {
            return value.get(field);
        }
    }

    private static final byte MAGIC_BYTE = 0;
    private static final Duration POLL = Duration.ofMillis(500);

    private final String bootstrapServers;
    private final String topic;
    private final GenericDatumReader<GenericRecord> decoder;

    TopicReader(String bootstrapServers, String topic, Path schemaFile) {
        this.bootstrapServers = bootstrapServers;
        this.topic = topic;
        try {
            this.decoder = new GenericDatumReader<>(new Schema.Parser().parse(Files.readString(schemaFile)));
        } catch (IOException unreadable) {
            throw new UncheckedIOException("cannot read " + schemaFile, unreadable);
        }
    }

    /** Every record on the topic at the moment of the call. */
    List<Position> readAll() {
        Properties settings = new Properties();
        settings.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
        settings.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        settings.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, ByteArrayDeserializer.class);
        settings.put(ConsumerConfig.ENABLE_AUTO_COMMIT_CONFIG, false);
        try (KafkaConsumer<String, byte[]> consumer = new KafkaConsumer<>(settings)) {
            Set<TopicPartition> partitions = consumer.partitionsFor(topic).stream()
                    .map(info -> new TopicPartition(info.topic(), info.partition()))
                    .collect(Collectors.toSet());
            consumer.assign(partitions);
            consumer.seekToBeginning(partitions);
            Map<TopicPartition, Long> ends = consumer.endOffsets(partitions);
            List<Position> found = new ArrayList<>();
            while (!reached(consumer, ends)) {
                for (ConsumerRecord<String, byte[]> record : consumer.poll(POLL)) {
                    found.add(decode(record));
                }
            }
            return found;
        }
    }

    private static boolean reached(KafkaConsumer<String, byte[]> consumer, Map<TopicPartition, Long> ends) {
        return ends.entrySet().stream().allMatch(end -> consumer.position(end.getKey()) >= end.getValue());
    }

    private Position decode(ConsumerRecord<String, byte[]> record) {
        ByteBuffer framed = ByteBuffer.wrap(record.value());
        byte magic = framed.get();
        if (magic != MAGIC_BYTE) {
            throw new IllegalStateException("record at offset " + record.offset() + " does not start with the Confluent magic byte");
        }
        int schemaId = framed.getInt();
        BinaryDecoder binary = DecoderFactory.get()
                .binaryDecoder(record.value(), framed.position(), framed.remaining(), null);
        try {
            return new Position(record.key(), schemaId, decoder.read(null, binary));
        } catch (IOException malformed) {
            throw new UncheckedIOException("record at offset " + record.offset() + " does not decode against the schema", malformed);
        }
    }
}

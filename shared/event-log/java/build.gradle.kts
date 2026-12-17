plugins {
    id("transitfeed.java-conventions")
    `java-library`
    id("io.spring.dependency-management") version "1.1.7"
}

group = "dev.transitfeed"
version = "0.0.1-SNAPSHOT"

dependencyManagement {
    imports {
        mavenBom("org.springframework.boot:spring-boot-dependencies:4.2.0")
    }
}

// One-way pin: Spring Boot 4.2's dependency management resolves kafka-clients to 4.4.0, newer than
// the broker (ADR 0001, ADR 0009). The dependency-management plugin is applied, so Boot's managed
// `kafka.version` property is overridden; a strictly constraint is not needed.
extra["kafka.version"] = "4.3.2"

dependencies {
    // Types of the library's public signatures.
    api("org.apache.kafka:kafka-clients")
    api("org.springframework:spring-context")
    // The Confluent release of the pinned Schema Registry image, and the Avro its parent POM declares.
    implementation("io.confluent:kafka-avro-serializer:8.4.1")
    implementation("org.apache.avro:avro:1.12.1")
    implementation("org.slf4j:slf4j-api")
    implementation("org.jspecify:jspecify")
    // The annotations of the settings records; the service that uses the library has both at run time.
    compileOnly("org.springframework.boot:spring-boot")
    compileOnly("org.hibernate.validator:hibernate-validator")

    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("org.assertj:assertj-core")
    testImplementation("org.testcontainers:testcontainers-kafka")
    // The tests read what the consumer logs.
    testImplementation("ch.qos.logback:logback-classic")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

import org.gradle.api.artifacts.component.ComponentIdentifier
import org.gradle.api.artifacts.result.ResolvedComponentResult
import org.gradle.api.artifacts.result.ResolvedDependencyResult
import java.util.concurrent.ThreadLocalRandom

plugins {
    java
}

group = "dev.transitfeed"
version = "0.0.1-SNAPSHOT"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(21)
    }
}

// Exact versions sit in this file; the lockfile holds the transitive set (PLAT-05).
// Refresh with `./gradlew :tests:e2e:dependencies --write-locks`.
dependencyLocking {
    lockAllConfigurations()
}

repositories {
    mavenCentral()
}

dependencies {
    testImplementation("org.junit.jupiter:junit-jupiter:6.1.3")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher:6.1.3")
    testImplementation("org.testcontainers:testcontainers:2.0.5")
    testImplementation("org.testcontainers:testcontainers-kafka:2.0.5")
    // The test reads the topic with the same client version as the broker (ADR 0001); a
    // `strictly` constraint makes any other resolution fail instead of being picked silently.
    testImplementation("org.apache.kafka:kafka-clients") {
        version { strictly("4.3.2") }
    }
    // The wire format of a record value is the Confluent framing around Avro binary; the test
    // decodes it against the schema file, the one source of the record's shape.
    testImplementation("org.apache.avro:avro:1.12.1")
    testImplementation("com.networknt:json-schema-validator:3.0.9")
    testImplementation("tools.jackson.core:jackson-databind:3.1.8")
    // jackson 2.x arrives transitively (Testcontainers' docker-java) at 2.20.0, which has sixteen
    // advisories fixed by 2.21.7 (OSV-Scanner, 2026-11-27).
    constraints {
        testImplementation("com.fasterxml.jackson.core:jackson-core:2.21.7") {
            because("GHSA-7hhh-6rmp-j9qf and four more are fixed in 2.21.7")
        }
        testImplementation("com.fasterxml.jackson.core:jackson-databind:2.21.7") {
            because("GHSA-wv8q-qhhj-9h54 and ten more are fixed in 2.21.7")
        }
    }
}

tasks.withType<Test> {
    useJUnitPlatform()
    // The containers and the images they run are not Gradle inputs, so a result must never be
    // reused: a rebuilt image has to run again.
    outputs.upToDateWhen { false }
    systemProperty("repo.root", rootProject.projectDir.absolutePath)
    providers.gradleProperty("e2eLogsDir").orNull?.let { systemProperty("e2e.logs.dir", it) }
    // junit-platform.properties turns on random class and method order. JUnit logs its seed at a
    // level the Gradle test worker does not show, so the seed is chosen here and printed: a failure
    // that depends on order is repeated with -Pe2eSeed=<seed>.
    val orderSeed = providers.gradleProperty("e2eSeed")
        .getOrElse(ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE).toString())
    systemProperty("junit.jupiter.execution.order.random.seed", orderSeed)
    doFirst { logger.lifecycle("random order seed $orderSeed; repeat the order with -Pe2eSeed=$orderSeed") }
    testLogging {
        events("passed", "failed", "skipped")
        showStandardStreams = false
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}

// The literal is the broker version from ADR 0001 and is deliberately not derived from the
// dependency declaration above, so changing one cannot change what this check demands. Only the
// test classpath is checked: this project has no main source set and its runtimeClasspath is empty,
// so checking it would trip the absent-artifact failure on every run.
val verifyKafkaClients = tasks.register("verifyKafkaClients") {
    group = "verification"
    description = "Fails unless every resolved kafka-clients is 4.3.2 on the test runtime classpath."
    val configurationNames = listOf("testRuntimeClasspath")
    val resolutions = configurationNames.map { name ->
        name to configurations.named(name).flatMap { it.incoming.resolutionResult.rootComponent }
    }
    doLast {
        val pinned = "4.3.2"
        for ((name, root) in resolutions) {
            val seen = mutableSetOf<String>()
            val queue = ArrayDeque<ResolvedComponentResult>()
            queue.addLast(root.get())
            val visited = mutableSetOf<ComponentIdentifier>()
            while (queue.isNotEmpty()) {
                val component = queue.removeFirst()
                if (!visited.add(component.id)) continue
                val module = component.moduleVersion
                if (module != null && module.group == "org.apache.kafka" && module.name == "kafka-clients") {
                    seen.add(module.version)
                }
                for (edge in component.dependencies) {
                    if (edge is ResolvedDependencyResult) queue.addLast(edge.selected)
                }
            }
            if (seen.isEmpty()) {
                throw GradleException("kafka-clients is absent from $name; the pin would pass vacuously")
            }
            if (seen != setOf(pinned)) {
                throw GradleException("kafka-clients resolves to $seen in $name; the broker pin is $pinned (ADR 0001)")
            }
            logger.lifecycle("kafka-clients $pinned verified in $name")
        }
    }
}

tasks.named("check") {
    dependsOn(verifyKafkaClients)
}

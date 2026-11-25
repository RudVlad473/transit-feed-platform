import org.gradle.api.artifacts.component.ComponentIdentifier
import org.gradle.api.artifacts.result.ResolvedComponentResult
import org.gradle.api.artifacts.result.ResolvedDependencyResult

plugins {
    java
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
}

group = "dev.transitfeed"
version = "0.0.1-SNAPSHOT"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(21)
    }
}

repositories {
    mavenCentral()
    maven {
        url = uri("https://packages.confluent.io/maven/")
        content {
            includeGroup("io.confluent")
            includeGroup("org.apache.avro")
        }
    }
}

// One-way pin: Spring Boot 4.2's dependency management resolves kafka-clients to 4.4.0, but the
// broker is 4.3.2 (ADR 0001, ADR 0009). The dependency-management plugin is applied, so Boot's
// managed `kafka.version` property is overridden; a strictly constraint is not needed.
val kafkaClientsVersion: String = providers.gradleProperty("kafkaClientsVersion").getOrElse("4.3.2")
extra["kafka.version"] = kafkaClientsVersion

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.apache.kafka:kafka-clients")
    implementation("org.jspecify:jspecify")

    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("com.tngtech.archunit:archunit-junit5:1.5.1")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<Test> {
    useJUnitPlatform()
    testLogging {
        events("passed", "failed", "skipped")
    }
}

// The literal is the broker version from ADR 0001 and is deliberately not derived from
// kafkaClientsVersion, so changing the override cannot change what this check demands.
val verifyKafkaClients = tasks.register("verifyKafkaClients") {
    group = "verification"
    description = "Fails unless every resolved kafka-clients is 4.3.2 on the runtime and test classpaths."
    val configurationNames = listOf("runtimeClasspath", "testRuntimeClasspath")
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

import org.gradle.api.artifacts.component.ComponentIdentifier
import org.gradle.api.artifacts.result.ResolvedComponentResult
import org.gradle.api.artifacts.result.ResolvedDependencyResult

plugins {
    // Toolchain, locking, repositories, Error Prone, Checkstyle and test settings (buildSrc).
    id("transitfeed.java-conventions")
    id("org.springframework.boot") version "4.2.0"
    id("io.spring.dependency-management") version "1.1.7"
    id("com.github.davidmc24.gradle.plugin.avro") version "1.9.1"
}

group = "dev.transitfeed"
version = "0.0.1-SNAPSHOT"

// One-way pin: Spring Boot 4.2's dependency management resolves kafka-clients to 4.4.0, but the
// broker is 4.3.2 (ADR 0001, ADR 0009). The dependency-management plugin is applied, so Boot's
// managed `kafka.version` property is overridden; a strictly constraint is not needed.
extra["kafka.version"] = "4.3.2"

dependencies {
    implementation(project(":event-log-client"))
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    // The Prometheus exposition of the Micrometer meters; the version is Spring Boot's managed
    // 1.18.0, the line already locked for micrometer-core.
    implementation("io.micrometer:micrometer-registry-prometheus")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.apache.kafka:kafka-clients")
    implementation("org.jspecify:jspecify")
    // 1.12.1 is the Avro that io.confluent:kafka-avro-serializer 8.4.1 declares in its parent POM
    // (avro.version). The runtime must be at least as new as the Avro plugin's compiler.
    implementation("org.apache.avro:avro:1.12.1")
    // The Confluent release of the pinned Schema Registry image.
    implementation("io.confluent:kafka-avro-serializer:8.4.1")

    // Guava arrives transitively through io.confluent:kafka-avro-serializer at 32.0.1-jre, which has
    // CVE-2026-102554 (denial of service on deserialization); 33.7.2 is the fixed release.
    constraints {
        implementation("com.google.guava:guava:33.7.2-jre") {
            because("CVE-2026-102554 is fixed in 33.7.2; the Confluent serializer pulls in 32.0.1")
        }
    }

    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.junit.jupiter:junit-jupiter")
    testImplementation("com.tngtech.archunit:archunit-junit5:1.5.1")
    testImplementation("com.networknt:json-schema-validator:3.0.9")
    testImplementation("org.jetbrains:jetCheck:0.3.0")
    testImplementation("org.testcontainers:testcontainers-kafka")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

// The Avro records come from the one schema source in the repository's schemas/ directory
// and are committed under src/generated/java so that a diff shows drift.
avro {
    stringType.set("String")
}

tasks.named<com.github.davidmc24.gradle.plugin.avro.GenerateAvroJavaTask>("generateAvroJava") {
    source(rootProject.file("schemas"))
    setOutputDir(file("src/generated/java"))
}

sourceSets.main {
    java.srcDir("src/generated/java")
}

tasks.named<Checkstyle>("checkstyleMain") {
    exclude { it.file.path.contains("/src/generated/") } // generated classes hold `default` labels, which the closed-set rule bans; matched on the file path because an exclude pattern is relative to its source root
}

// The literal is the broker version from ADR 0001 and is deliberately not derived from the
// kafka.version override above, so changing the override cannot change what this check demands.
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

// The closed-set rule has no natural failing input in the source sets, so a fixture outside them
// holds every form of a default label; a rule that is gone or blind to a form reports too few.
// It runs under the build's Checkstyle config, so it proves the rule that checks the sources.
val checkstyleRuleFixtures = tasks.register<Checkstyle>("checkstyleRuleFixtures") {
    source("src/ruleFixtures/java")
    include("**/*.java")
    classpath = files()
    isIgnoreFailures = true // the fixture violates the rule on purpose; verifyClosedSetRule reads the report, not the build
    reports {
        xml.required = true
        html.required = false
    }
}

fun countRuleViolations(report: File, messagePrefix: String): Int {
    val document = javax.xml.parsers.DocumentBuilderFactory.newInstance()
        .newDocumentBuilder()
        .parse(report)
    val errors = document.getElementsByTagName("error")
    return (0 until errors.length).count { index ->
        errors.item(index).attributes.getNamedItem("message").nodeValue.startsWith(messagePrefix)
    }
}

val verifyClosedSetRule = tasks.register("verifyClosedSetRule") {
    group = "verification"
    description = "Fails unless the closed-set Checkstyle rule finds exactly three default labels in the fixture."
    dependsOn(checkstyleRuleFixtures)
    val report = checkstyleRuleFixtures.flatMap { it.reports.xml.outputLocation }
    doLast {
        val matching = countRuleViolations(report.get().asFile, "A closed set is matched without default")
        if (matching != 3) {
            throw GradleException(
                "closedSetSwitchDefault found $matching violations in SwitchDefaultFixture.java, expected 3 " +
                    "(a default: label, a default -> label and a case null, default -> label); " +
                    "the rule is missing from checkstyle.xml or does not match one of the forms"
            )
        }
        logger.lifecycle("closedSetSwitchDefault found all 3 default forms in the fixture")
    }
}

val verifyQualifiedNameRule = tasks.register("verifyQualifiedNameRule") {
    group = "verification"
    description = "Fails unless the qualified-name Checkstyle rule finds exactly three inline names in the fixture."
    dependsOn(checkstyleRuleFixtures)
    val report = checkstyleRuleFixtures.flatMap { it.reports.xml.outputLocation }
    doLast {
        val matching = countRuleViolations(report.get().asFile, "A name is written in full inline")
        if (matching != 3) {
            throw GradleException(
                "qualifiedNameInline found $matching violations in QualifiedNameFixture.java, expected 3 " +
                    "(a field type, a return type and a new expression); " +
                    "the rule is missing from checkstyle.xml or does not match one of the forms"
            )
        }
        logger.lifecycle("qualifiedNameInline found all 3 inline names in the fixture")
    }
}

tasks.named("check") {
    dependsOn(verifyKafkaClients, verifyClosedSetRule, verifyQualifiedNameRule)
}

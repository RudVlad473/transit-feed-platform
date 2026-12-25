plugins {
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

// TODO: https://www.cve.org/CVERecord?id=CVE-2026-118028 - Spring Boot 4.2.0 manages Tomcat 11.0.27;
// drop this override once a Boot release manages 11.0.29 or later.
extra["tomcat.version"] = "11.0.29"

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

    // The Confluent release of the pinned Schema Registry image. Only the tests use it here; the
    // running service gets it through :event-log-client.
    testImplementation("io.confluent:kafka-avro-serializer:8.4.1")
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
    source(file("../../schemas"))
    setOutputDir(file("src/generated/java"))
}

sourceSets.main {
    java.srcDir("src/generated/java")
}

tasks.named<Checkstyle>("checkstyleMain") {
    exclude { it.file.path.contains("/src/generated/") } // generated classes hold `default` labels, which the closed-set rule bans; matched on the file path because an exclude pattern is relative to its source root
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
    dependsOn(verifyClosedSetRule, verifyQualifiedNameRule)
}

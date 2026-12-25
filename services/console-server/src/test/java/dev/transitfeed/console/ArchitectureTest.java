package dev.transitfeed.console;

import static com.tngtech.archunit.base.DescribedPredicate.alwaysTrue;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;
import static com.tngtech.archunit.library.Architectures.onionArchitecture;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaParameter;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import java.lang.reflect.AnnotatedElement;
import java.util.List;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.web.bind.annotation.RequestMapping;

class ArchitectureTest {

    private static final String ROOT = "dev.transitfeed.console";
    private static final String WEB_ADAPTER = ROOT + ".adapter.inbound.web..";
    private static final String KAFKA_ADAPTER = ROOT + ".adapter.inbound.kafka..";
    private static final String STREAM_ADAPTER = ROOT + ".adapter.outbound.stream..";
    private static final String METRICS_ADAPTER = ROOT + ".adapter.outbound.metrics..";
    private static final String HISTORY_ADAPTER = ROOT + ".adapter.outbound.history..";

    /** camelCase segments or path variables, the last with a custom method's :verb or without. */
    private static final Pattern CAMEL_CASE_PATH =
            Pattern.compile("(/([a-z][a-zA-Z0-9]*|\\{[a-zA-Z]+}))+(:[a-z][a-zA-Z0-9]*)?");

    /**
     * TODO: .planning/todos/pending/2026-12-25-remove-the-released-paths-of-server-time-and-the-stream.md -
     * remove each released path, and its mapping, after the first release that serves the new one.
     */
    private static final Set<String> RELEASED_PATHS =
            Set.of("/api/v1/server-time", "/api/v1/vehicle-positions/stream");

    /** Only this service's classes: the generated Avro classes under dev.transitfeed.events have nested builders. */
    private static final JavaClasses CLASSES = new ClassFileImporter().importPackages(ROOT);

    private static final JavaClasses PRODUCTION_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(ROOT);

    private static final JavaClasses TEST_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.ONLY_INCLUDE_TESTS)
            .importPackages(ROOT);

    /** For the conventions the event-log library keeps too; the layer rules are this service's alone. */
    private static final JavaClasses SERVICE_AND_LIBRARY_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(ROOT, "dev.transitfeed.eventlog");

    @Test
    void genericRecord_usedOutsideVehiclePositionMapper_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .doNotHaveFullyQualifiedName(ROOT + ".adapter.inbound.kafka.VehiclePositionMapper")
                        .should()
                        .dependOnClassesThat()
                        .haveFullyQualifiedName("org.apache.avro.generic.GenericRecord")
                        .because("foreign Avro data is converted to non-null types in the boundary mapper only");

        rule.check(CLASSES);
    }

    @Test
    void layerDirectionOrAdapterIndependence_violated_failsTheBuild() {
        ArchRule rule =
                onionArchitecture()
                        .domainModels(ROOT + ".domain..")
                        .domainServices(ROOT + ".domain..")
                        .applicationServices(ROOT + ".application..")
                        .adapter("web", WEB_ADAPTER)
                        .adapter("kafka", KAFKA_ADAPTER)
                        .adapter("stream", STREAM_ADAPTER)
                        .adapter("metrics", METRICS_ADAPTER)
                        .adapter("history", HISTORY_ADAPTER)
                        .withOptionalLayers(true)
                        .ignoreDependency(resideInAPackage(ROOT + ".config.."), alwaysTrue())
                        .ensureAllClassesAreContainedInArchitectureIgnoring(ROOT, ROOT + ".config..");

        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void domainOrApplicationClass_dependingOnATechnology_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .resideInAnyPackage(ROOT + ".domain..", ROOT + ".application..")
                        .should()
                        .dependOnClassesThat()
                        .resideInAnyPackage(
                                ROOT + ".config..",
                                "org.springframework..",
                                "org.apache.kafka..",
                                "io.confluent..",
                                "org.apache.avro..",
                                "dev.transitfeed.events..",
                                "dev.transitfeed.eventlog..",
                                "io.micrometer..",
                                "jakarta.servlet..",
                                "com.fasterxml.jackson..",
                                "tools.jackson..")
                        .because("the core is given its outside effects as ports");

        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void eventLogClient_usedOutsideTheKafkaAdapterOrTheWiring_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .resideOutsideOfPackages(KAFKA_ADAPTER, ROOT + ".config..")
                        .should()
                        .dependOnClassesThat()
                        .resideInAPackage("dev.transitfeed.eventlog..")
                        .because("only the Kafka adapter and the wiring use the event-log client");

        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void lakeLibrary_usedByAnyClass_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .should()
                        .dependOnClassesThat()
                        .resideInAnyPackage(
                                "org.duckdb..",
                                "org.apache.iceberg..",
                                "org.apache.parquet..",
                                "org.apache.hadoop..",
                                "software.amazon.awssdk..")
                        .because("the history tables are the history reader's to read (ADR-tech-0023)");

        rule.check(CLASSES);
    }

    @Test
    void portClass_notAnInterfaceOrWithoutPortSuffix_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .resideInAPackage(ROOT + ".application.port..")
                        .should()
                        .beInterfaces()
                        .andShould()
                        .haveSimpleNameEndingWith("Port");

        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void enumOutsideEnumsFolderOrWithoutEnumSuffix_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areEnums()
                        .should()
                        .resideInAPackage("..enums..")
                        .andShould()
                        .haveSimpleNameEndingWith("Enum");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void recordOutsideRecordsFolderOrWithoutRecordSuffix_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areRecords()
                        .should()
                        .resideInAPackage("..records..")
                        .andShould()
                        .haveSimpleNameEndingWith("Record");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void throwableOutsideExceptionsFolderOrWithoutExceptionSuffix_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areAssignableTo(Throwable.class)
                        .should()
                        .resideInAPackage("..exceptions..")
                        .andShould()
                        .haveSimpleNameEndingWith("Exception");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void configurationClass_withoutConfigSuffix_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areAnnotatedWith("org.springframework.context.annotation.Configuration")
                        .should()
                        .haveSimpleNameEndingWith("Config");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void nestedType_inMainCode_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .areNotAnonymousClasses()
                        .should()
                        .beNestedClasses()
                        .because("main code declares every type at the top level; anonymous classes are exempt");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void nestedType_inTestCode_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .areNotAnonymousClasses()
                        .and()
                        .areNotAnnotatedWith("org.junit.jupiter.api.Nested")
                        .should()
                        .beNestedClasses()
                        .because("test code declares every type at the top level; JUnit's @Nested groups (X-08)"
                                + " and anonymous classes are the only nested types");

        rule.check(TEST_CLASSES);
    }

    @Test
    void autowiredField_inMainCode_failsTheBuild() {
        ArchRule rule =
                noFields()
                        .should()
                        .beAnnotatedWith("org.springframework.beans.factory.annotation.Autowired")
                        .because("dependencies come in through the constructor, so they can be final");

        rule.check(SERVICE_AND_LIBRARY_CLASSES);
    }

    @Test
    void requestParam_withoutValidationConstraint_failsTheBuild() {
        ArchRule rule =
                methods()
                        .should(haveEveryRequestParamValidated())
                        .because("data crossing the boundary is parsed over its whole shape");

        rule.check(CLASSES);
    }

    @Test
    void controller_withWrongSuffixOrPackage_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areAnnotatedWith("org.springframework.web.bind.annotation.RestController")
                        .should()
                        .resideInAnyPackage(WEB_ADAPTER, STREAM_ADAPTER)
                        .andShould()
                        .haveSimpleNameEndingWith("Controller");

        rule.check(CLASSES);
    }

    @Test
    void filter_withWrongSuffixOrPackage_failsTheBuild() {
        ArchRule rule =
                classes()
                        .that()
                        .areAssignableTo("org.springframework.web.filter.OncePerRequestFilter")
                        .should()
                        .resideInAPackage(WEB_ADAPTER)
                        .andShould()
                        .haveSimpleNameEndingWith("Filter");

        rule.check(CLASSES);
    }

    @Test
    void route_outsideApiV1_failsTheBuild() {
        ArchRule rule =
                methods()
                        .that(areRoutes())
                        .should(mapOnlyPaths("start /api/v1/ (X-09 check 1)", path -> path.startsWith("/api/v1/")));

        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void route_withASegmentThatIsNotCamelCase_failsTheBuild() {
        ArchRule rule =
                methods()
                        .that(areRoutes())
                        .should(mapOnlyPaths(
                                "hold only camelCase segments (X-09 check 2)",
                                path -> RELEASED_PATHS.contains(path)
                                        || CAMEL_CASE_PATH.matcher(path).matches()));

        rule.check(PRODUCTION_CLASSES);
    }

    private static DescribedPredicate<JavaMethod> areRoutes() {
        return DescribedPredicate.describe(
                "are routes",
                method -> AnnotatedElementUtils.hasAnnotation(method.reflect(), RequestMapping.class));
    }

    private static ArchCondition<JavaMethod> mapOnlyPaths(String description, Predicate<String> allowed) {
        return new ArchCondition<>(description) {
            @Override
            public void check(JavaMethod method, ConditionEvents events) {
                for (String prefix : mappedPaths(method.getOwner().reflect())) {
                    for (String path : mappedPaths(method.reflect())) {
                        if (!allowed.test(prefix + path)) {
                            events.add(SimpleConditionEvent.violated(
                                    method, method.getFullName() + " maps " + prefix + path));
                        }
                    }
                }
            }
        };
    }

    /** The paths of the element's mapping, one empty path when it names none. */
    private static List<String> mappedPaths(AnnotatedElement element) {
        RequestMapping mapping = AnnotatedElementUtils.findMergedAnnotation(element, RequestMapping.class);
        return mapping == null || mapping.path().length == 0 ? List.of("") : List.of(mapping.path());
    }

    private static ArchCondition<JavaMethod> haveEveryRequestParamValidated() {
        return new ArchCondition<>("carry a jakarta.validation constraint on every @RequestParam parameter") {
            @Override
            public void check(JavaMethod method, ConditionEvents events) {
                for (JavaParameter parameter : method.getParameters()) {
                    boolean isRequestParam =
                            parameter.isAnnotatedWith("org.springframework.web.bind.annotation.RequestParam");
                    boolean isValidated =
                            parameter.getAnnotations().stream()
                                    .anyMatch(annotation -> annotation
                                            .getRawType()
                                            .getPackageName()
                                            .equals("jakarta.validation.constraints"));
                    if (isRequestParam && !isValidated) {
                        events.add(SimpleConditionEvent.violated(
                                method,
                                method.getFullName() + " has a @RequestParam parameter without a"
                                        + " jakarta.validation.constraints annotation"));
                    }
                }
            }
        };
    }
}

package dev.transitfeed.console;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.domain.JavaParameter;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchCondition;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.lang.ConditionEvents;
import com.tngtech.archunit.lang.SimpleConditionEvent;
import org.junit.jupiter.api.Test;

class ArchitectureTest {

    private static final JavaClasses CLASSES = new ClassFileImporter().importPackages("dev.transitfeed.console");
    private static final JavaClasses PRODUCTION_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("dev.transitfeed.console");

    @Test
    void genericRecord_usedOutsideVehiclePositionMapper_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .doNotHaveFullyQualifiedName("dev.transitfeed.console.adapter.in.kafka.VehiclePositionMapper")
                        .should()
                        .dependOnClassesThat()
                        .haveFullyQualifiedName("org.apache.avro.generic.GenericRecord")
                        .allowEmptyShould(true)
                        .because("foreign Avro data is converted to non-null types in the boundary mapper only");
        rule.check(CLASSES);
    }

    // Neither of the next two rules allows an empty set: a moved or renamed package must not pass them.
    @Test
    void applicationClass_dependingOnAnAdapterOrFramework_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .resideInAPackage("dev.transitfeed.console.application..")
                        .should()
                        .dependOnClassesThat()
                        .resideInAnyPackage(
                                "dev.transitfeed.console.adapter..",
                                "dev.transitfeed.console.adapters..",
                                "dev.transitfeed.console.config..",
                                "org.springframework..",
                                "org.apache.kafka..",
                                "io.confluent..",
                                "org.apache.avro..",
                                "io.micrometer..",
                                "jakarta.servlet..",
                                "com.fasterxml.jackson..",
                                "tools.jackson..")
                        .because("the application is given its outside effects as ports");
        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void domainClass_dependingOnAnOuterPackage_failsTheBuild() {
        ArchRule rule =
                noClasses()
                        .that()
                        .resideInAPackage("dev.transitfeed.console.domain..")
                        .should()
                        .dependOnClassesThat()
                        .resideInAnyPackage(
                                "dev.transitfeed.console.application..",
                                "dev.transitfeed.console.adapter..",
                                "dev.transitfeed.console.adapters..",
                                "dev.transitfeed.console.config..",
                                "org.springframework..")
                        .because("dependencies point inward, to the domain");
        rule.check(PRODUCTION_CLASSES);
    }

    @Test
    void requestParam_withoutValidationConstraint_failsTheBuild() {
        ArchRule rule =
                methods()
                        .should(haveEveryRequestParamValidated())
                        .allowEmptyShould(true)
                        .because("data crossing the boundary is parsed over its whole shape");
        rule.check(CLASSES);
    }

    @Test
    void controllerAndFilter_withWrongSuffix_failsTheBuild() {
        ArchRule controllers =
                classes()
                        .that()
                        .resideInAPackage("..web..")
                        .and()
                        .areAnnotatedWith("org.springframework.web.bind.annotation.RestController")
                        .should()
                        .haveSimpleNameEndingWith("Controller")
                        .allowEmptyShould(true);
        ArchRule filters =
                classes()
                        .that()
                        .areAssignableTo("org.springframework.web.filter.OncePerRequestFilter")
                        .should()
                        .haveSimpleNameEndingWith("Filter")
                        .allowEmptyShould(true);
        controllers.check(CLASSES);
        filters.check(CLASSES);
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

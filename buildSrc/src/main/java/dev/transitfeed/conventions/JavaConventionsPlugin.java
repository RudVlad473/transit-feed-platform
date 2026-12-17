package dev.transitfeed.conventions;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import net.ltgt.gradle.errorprone.ErrorProneOptions;
import org.gradle.api.Action;
import org.gradle.api.GradleException;
import org.gradle.api.Plugin;
import org.gradle.api.Project;
import org.gradle.api.Task;
import org.gradle.api.artifacts.ModuleVersionIdentifier;
import org.gradle.api.artifacts.component.ComponentIdentifier;
import org.gradle.api.artifacts.result.DependencyResult;
import org.gradle.api.artifacts.result.ResolvedComponentResult;
import org.gradle.api.artifacts.result.ResolvedDependencyResult;
import org.gradle.api.plugins.ExtensionAware;
import org.gradle.api.plugins.JavaPluginExtension;
import org.gradle.api.plugins.quality.CheckstyleExtension;
import org.gradle.api.provider.Provider;
import org.gradle.api.tasks.TaskProvider;
import org.gradle.api.tasks.compile.JavaCompile;
import org.gradle.api.tasks.testing.Test;
import org.gradle.api.tasks.testing.logging.TestLogEvent;
import org.gradle.jvm.toolchain.JavaLanguageVersion;

/** The settings every Java project of the repository is built and checked with. */
public class JavaConventionsPlugin implements Plugin<Project> {

    @Override
    public void apply(Project project) {
        project.getPluginManager().apply("java");
        project.getPluginManager().apply("checkstyle");
        project.getPluginManager().apply("net.ltgt.errorprone");

        project.getExtensions().getByType(JavaPluginExtension.class)
                .getToolchain().getLanguageVersion().set(JavaLanguageVersion.of(21));
        resolveDependencies(project);
        compileWithErrorProne(project);
        checkStyle(project);
        runTests(project);
        constrainGuava(project);
        verifyKafkaClients(project);
    }

    private static void resolveDependencies(Project project) {
        // Exact versions sit in each build file; its lockfile holds the transitive set, so a drifted
        // resolution fails the build. Refresh with `./gradlew :<project>:dependencies --write-locks`.
        project.getDependencyLocking().lockAllConfigurations();

        project.getRepositories().mavenCentral();
        project.getRepositories().maven(confluent -> {
            confluent.setUrl("https://packages.confluent.io/maven/");
            confluent.content(content -> {
                content.includeGroup("io.confluent");
                content.includeGroup("org.apache.avro");
            });
        });

        project.getDependencies().add("errorprone", "com.google.errorprone:error_prone_core:2.53.0");
        project.getDependencies().add("errorprone", "com.uber.nullaway:nullaway:0.14.4");
    }

    private static void compileWithErrorProne(Project project) {
        project.getTasks().withType(JavaCompile.class).configureEach(compile -> {
            ErrorProneOptions errorprone = ((ExtensionAware) compile.getOptions())
                    .getExtensions().getByType(ErrorProneOptions.class);
            errorprone.error("NullAway", "FutureReturnValueIgnored", "ReturnValueIgnored", "MissingCasesInEnumSwitch");
            errorprone.option("NullAway:AnnotatedPackages", "dev.transitfeed");
            errorprone.option("NullAway:JSpecifyMode", "true");
            errorprone.option("NullAway:UnannotatedSubPackages", "dev.transitfeed.events"); // generated Avro records carry no nullness annotations, and their optional fields are null
            errorprone.getExcludedPaths().set(".*/src/generated/.*"); // generated Avro classes under src/generated are not edited by a human
        });
    }

    private static void checkStyle(Project project) {
        CheckstyleExtension checkstyle = project.getExtensions().getByType(CheckstyleExtension.class);
        checkstyle.setToolVersion("14.4.0");
        checkstyle.setConfigFile(project.getRootProject().file("config/checkstyle/checkstyle.xml"));
    }

    private static void runTests(Project project) {
        project.getTasks().withType(Test.class).configureEach(test -> {
            test.useJUnitPlatform();
            // A property test prints nothing when it passes, so the seed of its generator is chosen here
            // and printed: a failure is repeated with -PpropertySeed=<seed>.
            String propertySeed = project.getProviders().gradleProperty("propertySeed")
                    .getOrElse(Long.toString(ThreadLocalRandom.current().nextLong(1, Long.MAX_VALUE)));
            test.systemProperty("property.seed", propertySeed);
            // An anonymous class, not a lambda: Gradle cannot track a task action written as a Java lambda.
            test.doFirst(new Action<Task>() {
                @Override
                public void execute(Task task) {
                    task.getLogger().lifecycle(
                            "property seed {}; replay with -PpropertySeed={}", propertySeed, propertySeed);
                }
            });
            test.getTestLogging().events(TestLogEvent.PASSED, TestLogEvent.FAILED, TestLogEvent.SKIPPED);
        });
    }

    // Guava arrives transitively through io.confluent:kafka-avro-serializer at 32.0.1-jre, which has
    // CVE-2026-102554 (denial of service on deserialization); 33.7.2 is the fixed release.
    private static void constrainGuava(Project project) {
        project.getDependencies().getConstraints().add(
                "implementation",
                "com.google.guava:guava:33.7.2-jre",
                constraint -> constraint.because(
                        "CVE-2026-102554 is fixed in 33.7.2; the Confluent serializer pulls in 32.0.1"));
    }

    // The literal is the broker version from ADR 0001 and is deliberately not derived from a project's
    // kafka.version override, so changing an override cannot change what this check demands.
    private static void verifyKafkaClients(Project project) {
        String pinned = "4.3.2";
        String projectPath = project.getPath();
        Map<String, Provider<ResolvedComponentResult>> resolutions = new LinkedHashMap<>();
        for (String configurationName : List.of("runtimeClasspath", "testRuntimeClasspath")) {
            resolutions.put(configurationName, project.getConfigurations().named(configurationName)
                    .flatMap(configuration -> configuration.getIncoming().getResolutionResult().getRootComponent()));
        }

        TaskProvider<Task> verify = project.getTasks().register("verifyKafkaClients", task -> {
            task.setGroup("verification");
            task.setDescription("Fails unless every resolved kafka-clients is " + pinned
                    + " on the runtime and test classpaths.");
            task.doLast(new Action<Task>() {
                @Override
                public void execute(Task executed) {
                    resolutions.forEach((configurationName, root) -> {
                        String where = projectPath + " " + configurationName;
                        Set<String> seen = kafkaClientsVersions(root.get());
                        if (seen.isEmpty()) {
                            throw new GradleException(
                                    "kafka-clients is absent from " + where + "; the pin would pass vacuously");
                        }
                        if (!seen.equals(Set.of(pinned))) {
                            throw new GradleException("kafka-clients resolves to " + seen + " in " + where
                                    + "; the broker pin is " + pinned + " (ADR 0001)");
                        }
                        executed.getLogger().lifecycle("kafka-clients {} verified in {}", pinned, where);
                    });
                }
            });
        });
        project.getTasks().named("check").configure(check -> check.dependsOn(verify));
    }

    private static Set<String> kafkaClientsVersions(ResolvedComponentResult root) {
        Set<String> versions = new LinkedHashSet<>();
        Set<ComponentIdentifier> visited = new HashSet<>();
        Deque<ResolvedComponentResult> queue = new ArrayDeque<>(List.of(root));
        while (!queue.isEmpty()) {
            ResolvedComponentResult component = queue.removeFirst();
            if (!visited.add(component.getId())) {
                continue;
            }
            ModuleVersionIdentifier module = component.getModuleVersion();
            if (module != null && module.getGroup().equals("org.apache.kafka")
                    && module.getName().equals("kafka-clients")) {
                versions.add(module.getVersion());
            }
            for (DependencyResult edge : component.getDependencies()) {
                if (edge instanceof ResolvedDependencyResult resolved) {
                    queue.addLast(resolved.getSelected());
                }
            }
        }
        return versions;
    }
}

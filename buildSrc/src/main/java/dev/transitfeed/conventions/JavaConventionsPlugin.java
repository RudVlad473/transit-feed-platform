package dev.transitfeed.conventions;

import java.util.concurrent.ThreadLocalRandom;
import net.ltgt.gradle.errorprone.ErrorProneOptions;
import org.gradle.api.Action;
import org.gradle.api.Plugin;
import org.gradle.api.Project;
import org.gradle.api.Task;
import org.gradle.api.plugins.ExtensionAware;
import org.gradle.api.plugins.JavaPluginExtension;
import org.gradle.api.plugins.quality.CheckstyleExtension;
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
}

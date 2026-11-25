package dev.transitfeed.console;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.Set;
import java.util.TreeSet;
import org.jspecify.annotations.NullMarked;
import org.junit.jupiter.api.Test;

class NullMarkedPackagesTest {

    @Test
    void everyPackage_ofConsoleServer_isNullMarked() {
        Set<String> packages = new TreeSet<>();
        for (JavaClass javaClass :
                new ClassFileImporter()
                        .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                        .importPackages("dev.transitfeed.console")) {
            packages.add(javaClass.getPackageName());
        }
        assertThat(packages).isNotEmpty();

        Set<String> notNullMarked = new TreeSet<>();
        for (String packageName : packages) {
            if (!isNullMarked(packageName)) {
                notNullMarked.add(packageName);
            }
        }
        assertThat(notNullMarked)
                .as("packages without a package-info.java annotated @NullMarked")
                .isEmpty();
    }

    private static boolean isNullMarked(String packageName) {
        try {
            return Class.forName(packageName + ".package-info").isAnnotationPresent(NullMarked.class);
        } catch (ClassNotFoundException absent) {
            return false;
        }
    }
}

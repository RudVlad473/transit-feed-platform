// The build logic the Java projects share. A Java plugin class, not a precompiled script: `kotlin-dsl` would
// be a new artifact.
plugins {
    `java-gradle-plugin`
}

repositories {
    gradlePluginPortal()
}

dependencies {
    implementation("net.ltgt.gradle:gradle-errorprone-plugin:5.2.0")
}

gradlePlugin {
    plugins {
        create("javaConventions") {
            id = "transitfeed.java-conventions"
            implementationClass = "dev.transitfeed.conventions.JavaConventionsPlugin"
        }
    }
}

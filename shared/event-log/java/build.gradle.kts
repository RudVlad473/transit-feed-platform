plugins {
    // Toolchain, locking, repositories, Error Prone, Checkstyle and test settings (buildSrc).
    id("transitfeed.java-conventions")
}

group = "dev.transitfeed"
version = "0.0.1-SNAPSHOT"

dependencies {
    testImplementation("org.junit.jupiter:junit-jupiter:6.1.3")
    testImplementation("org.assertj:assertj-core:3.27.7")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher:6.1.3")
}

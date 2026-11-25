rootProject.name = "transit-feed-platform"

include("console-server")
project(":console-server").projectDir = file("services/console-server")

include(":tests:e2e")

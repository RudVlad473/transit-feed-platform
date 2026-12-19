rootProject.name = "transit-feed-platform"

include("console-server")
project(":console-server").projectDir = file("../../../services/console-server")
include("event-log-client")
project(":event-log-client").projectDir = file("../../libs/event-log/java")

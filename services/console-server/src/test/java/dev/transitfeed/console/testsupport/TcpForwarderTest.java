package dev.transitfeed.console.testsupport;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import org.junit.jupiter.api.Test;

class TcpForwarderTest {

    /** Many rounds, because a close that returns early loses the race for the port only now and then. */
    @Test
    void open_straightAfterACloseThatCutAConnection_takesThePortAgain() throws IOException {
        InetAddress loopback = InetAddress.getLoopbackAddress();
        try (ServerSocket target = new ServerSocket(0, 0, loopback);
                TcpForwarder forwarder = new TcpForwarder(loopback.getHostAddress(), target.getLocalPort())) {
            target.setSoTimeout(5_000);
            for (int round = 0; round < 500; round++) {
                forwarder.open();
                try (Socket client = new Socket(loopback, forwarder.port());
                        Socket relayed = target.accept()) {
                    forwarder.close();
                }
            }
            forwarder.open();
            try (Socket client = new Socket(loopback, forwarder.port());
                    Socket relayed = target.accept()) {
                relayed.setSoTimeout(5_000);
                client.getOutputStream().write(42);

                assertThat(relayed.getInputStream().read()).isEqualTo(42);
            }
        }
    }
}

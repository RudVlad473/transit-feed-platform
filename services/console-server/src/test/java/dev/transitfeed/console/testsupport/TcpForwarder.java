package dev.transitfeed.console.testsupport;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * A loopback port that relays each connection to a target while open and refuses connections while
 * closed. It starts closed, and the port is the same across openings.
 */
public final class TcpForwarder implements AutoCloseable {

    private final String targetHost;
    private final int targetPort;
    private final int port;
    private final List<Socket> relayed = new ArrayList<>();
    private @Nullable ServerSocket listening;

    public TcpForwarder(String targetHost, int targetPort) throws IOException {
        this.targetHost = targetHost;
        this.targetPort = targetPort;
        try (ServerSocket reservation = new ServerSocket(0, 0, InetAddress.getLoopbackAddress())) {
            this.port = reservation.getLocalPort();
        }
    }

    public int port() {
        return port;
    }

    public synchronized void open() throws IOException {
        ServerSocket server = new ServerSocket();
        server.setReuseAddress(true);
        server.bind(new InetSocketAddress(InetAddress.getLoopbackAddress(), port));
        listening = server;
        Thread.ofVirtual().name("tcp-forwarder-accept").start(() -> accept(server));
    }

    /** Stops listening and cuts every relayed connection. */
    @Override
    public synchronized void close() throws IOException {
        ServerSocket server = listening;
        listening = null;
        if (server != null) {
            server.close();
        }
        for (Socket socket : relayed) {
            socket.close();
        }
        relayed.clear();
    }

    private void accept(ServerSocket server) {
        try {
            while (true) {
                relay(server, server.accept());
            }
        } catch (IOException closed) {
            // close() closed the server socket, or the target stopped answering
        }
    }

    private synchronized void relay(ServerSocket server, Socket client) throws IOException {
        if (server.isClosed()) {
            client.close();
            return;
        }
        Socket target = new Socket(targetHost, targetPort);
        relayed.add(client);
        relayed.add(target);
        copy(client, target);
        copy(target, client);
    }

    private static void copy(Socket from, Socket to) {
        Thread.ofVirtual().name("tcp-forwarder-copy").start(() -> {
            try (from; to) {
                from.getInputStream().transferTo(to.getOutputStream());
            } catch (IOException closed) {
                // one side ended the connection, or close() did
            }
        });
    }
}

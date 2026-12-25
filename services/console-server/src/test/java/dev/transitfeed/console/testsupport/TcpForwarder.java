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
    private final List<Thread> blocked = new ArrayList<>();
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
        blocked.add(Thread.ofVirtual().name("tcp-forwarder-accept").start(() -> accept(server)));
    }

    /**
     * Stops listening and cuts every relayed connection. Returns once no thread is still blocked on one of
     * them: until then the JDK has not finished closing its socket, and the port cannot be bound again.
     */
    @Override
    public void close() throws IOException {
        for (Thread thread : cut()) {
            try {
                thread.join();
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw new IOException("interrupted while closing", interrupted);
            }
        }
    }

    private synchronized List<Thread> cut() throws IOException {
        ServerSocket server = listening;
        listening = null;
        if (server != null) {
            server.close();
        }
        for (Socket socket : relayed) {
            socket.close();
        }
        relayed.clear();
        List<Thread> ending = List.copyOf(blocked);
        blocked.clear();
        return ending;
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
        blocked.add(copy(client, target));
        blocked.add(copy(target, client));
    }

    private static Thread copy(Socket from, Socket to) {
        return Thread.ofVirtual().name("tcp-forwarder-copy").start(() -> {
            try (from; to) {
                from.getInputStream().transferTo(to.getOutputStream());
            } catch (IOException closed) {
                // one side ended the connection, or close() did
            }
        });
    }
}

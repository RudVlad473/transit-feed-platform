package dev.transitfeed.console.testsupport;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

/**
 * One GET over a socket of its own with a small receive buffer, so that the server's write of a large
 * answer blocks until the test reads it.
 */
public final class SlowClient implements AutoCloseable {

    private final Socket socket;

    private SlowClient(Socket socket) {
        this.socket = socket;
    }

    /** Sends the request and reads nothing. */
    public static SlowClient send(int port, String path, String accept) throws IOException {
        Socket socket = new Socket();
        socket.setReceiveBufferSize(1024);
        socket.setSoTimeout(30_000);
        socket.connect(new InetSocketAddress(InetAddress.getLoopbackAddress(), port));
        socket.getOutputStream()
                .write(("GET " + path + " HTTP/1.1\r\nHost: localhost\r\nAccept: " + accept
                                + "\r\nConnection: close\r\n\r\n")
                        .getBytes(StandardCharsets.US_ASCII));
        socket.getOutputStream().flush();
        return new SlowClient(socket);
    }

    /** The status line and the header lines; the body stays unread. */
    public List<String> fetchHead() throws IOException {
        InputStream in = socket.getInputStream();
        ByteArrayOutputStream head = new ByteArrayOutputStream();
        while (!head.toString(StandardCharsets.US_ASCII).endsWith("\r\n\r\n")) {
            int next = in.read();
            if (next < 0) {
                throw new IOException("the connection ended inside the head");
            }
            head.write(next);
        }
        return head.toString(StandardCharsets.US_ASCII).strip().lines().toList();
    }

    /** The answer as it arrives, head included, each read failing after the timeout. */
    public InputStream fetchStream(Duration readTimeout) throws IOException {
        socket.setSoTimeout(Math.toIntExact(readTimeout.toMillis()));
        return socket.getInputStream();
    }

    /** Reads that many bytes of the answer, or all there is, and stops again. */
    public void fetchPart(int bytes) throws IOException {
        socket.setReceiveBufferSize(65_536);
        socket.getInputStream().readNBytes(bytes);
    }

    /** Reads what is left of the answer, to the end of the connection. */
    public void fetchRest() throws IOException {
        socket.setReceiveBufferSize(65_536);
        socket.getInputStream().transferTo(OutputStream.nullOutputStream());
    }

    @Override
    public void close() throws IOException {
        socket.close();
    }
}

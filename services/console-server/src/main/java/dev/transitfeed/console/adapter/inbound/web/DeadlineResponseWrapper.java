package dev.transitfeed.console.adapter.inbound.web;

import jakarta.servlet.ServletOutputStream;
import jakarta.servlet.WriteListener;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpServletResponseWrapper;
import java.io.IOException;
import java.time.Duration;
import org.jspecify.annotations.Nullable;

/**
 * A response whose body has to be written within a time counted from its first byte. A write after
 * that fails, which ends a client that keeps reading a little and so never meets the container's
 * write timeout. A write that is already blocked is not interrupted: the container's timeout ends it
 * if the client stops reading. Only the output stream is bounded, not the writer.
 */
final class DeadlineResponseWrapper extends HttpServletResponseWrapper {

    private final Duration deadline;
    private @Nullable ServletOutputStream bounded;
    private long firstWriteNanos;
    private boolean written;
    private boolean cutShort;

    DeadlineResponseWrapper(HttpServletResponse response, Duration deadline) {
        super(response);
        this.deadline = deadline;
    }

    /** Whether a write was refused, so that the client has only a part of the body. */
    boolean isCutShort() {
        return cutShort;
    }

    @Override
    public ServletOutputStream getOutputStream() throws IOException {
        if (bounded == null) {
            ServletOutputStream out = super.getOutputStream();
            bounded =
                    new ServletOutputStream() {
                        @Override
                        public void write(int value) throws IOException {
                            requireTimeLeft();
                            out.write(value);
                        }

                        @Override
                        public void write(byte[] bytes, int offset, int length) throws IOException {
                            requireTimeLeft();
                            out.write(bytes, offset, length);
                        }

                        @Override
                        public void flush() throws IOException {
                            requireTimeLeft();
                            out.flush();
                        }

                        @Override
                        public void close() throws IOException {
                            out.close();
                        }

                        @Override
                        public boolean isReady() {
                            return out.isReady();
                        }

                        @Override
                        public void setWriteListener(WriteListener listener) {
                            out.setWriteListener(listener);
                        }
                    };
        }
        return bounded;
    }

    private void requireTimeLeft() throws IOException {
        long now = System.nanoTime();
        if (!written) {
            written = true;
            firstWriteNanos = now;
        }
        if (now - firstWriteNanos > deadline.toNanos()) {
            cutShort = true;
            throw new IOException("the body was not read within " + deadline);
        }
    }
}

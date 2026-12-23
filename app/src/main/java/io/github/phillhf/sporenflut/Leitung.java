package io.github.phillhf.sporenflut;

import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.DataOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.Deflater;
import java.util.zip.Inflater;

/**
 * Eine Verbindung zu einem anderen Handy, egal ob über Bluetooth oder WLAN. Bewusst ohne Android-Klassen, damit sie am Rechner testbar ist.
 * Aufbau je Nachricht: 4 Byte Länge, 1 Byte Art (0 = Text, 1 = gepackter Text), Inhalt. Länge 0 ist ein Lebenszeichen.
 */
final class Leitung {
    interface Horcher {
        void nachricht(Leitung l, String text);

        void zu(Leitung l);
    }

    static final int HOECHSTENS = 4 << 20, TAKT = 2000, STILLE = 9000;
    private static final byte[] LEBT = new byte[0];

    final int nr;
    private final InputStream ein;
    private final OutputStream aus;
    private final Closeable dose;
    private final Horcher horcher;
    private final LinkedBlockingQueue<byte[]> post = new LinkedBlockingQueue<>(3000);
    private final AtomicBoolean zu = new AtomicBoolean();
    private volatile long gehoert = System.nanoTime();

    Leitung(int nr, InputStream ein, OutputStream aus, Closeable dose, Horcher horcher) {
        this.nr = nr;
        this.ein = ein;
        this.aus = aus;
        this.dose = dose;
        this.horcher = horcher;
    }

    void start() {
        faden("lesen", this::lesen);
        faden("schreiben", this::schreiben);
        faden("wache", this::wachen);
    }

    private void faden(String name, Runnable r) {
        Thread t = new Thread(r, "leitung-" + nr + "-" + name);
        t.setDaemon(true);
        t.start();
    }

    void senden(String text) {
        if (!zu.get() && !post.offer(text.getBytes(StandardCharsets.UTF_8))) schliessen(); // Gegenstelle nimmt nichts mehr ab
    }

    /** Schickt noch, was wartet, und legt dann auf. */
    void auslaufen() {
        faden("ende", () -> {
            try {
                for (int i = 0; i < 20 && !post.isEmpty(); i++) Thread.sleep(50);
                Thread.sleep(150);
            } catch (InterruptedException e) { /* dann eben gleich */ }
            schliessen();
        });
    }

    void schliessen() {
        if (!zu.compareAndSet(false, true)) return;
        try {
            dose.close();
        } catch (IOException e) { /* ist schon zu */ }
        horcher.zu(this);
    }

    private void voll(byte[] b, int n) throws IOException {
        for (int da = 0; da < n; ) {
            int k = ein.read(b, da, n - da);
            if (k < 0) throw new EOFException();
            da += k;
            gehoert = System.nanoTime(); // auch Teilstücke zählen, große Karten brauchen über Bluetooth etwas
        }
    }

    private void lesen() {
        try {
            byte[] kopf = new byte[4], art = new byte[1];
            while (!zu.get()) {
                voll(kopf, 4);
                int n = (kopf[0] & 255) << 24 | (kopf[1] & 255) << 16 | (kopf[2] & 255) << 8 | (kopf[3] & 255);
                if (n == 0) continue;
                if (n < 0 || n > HOECHSTENS) throw new IOException("Nachricht zu groß");
                voll(art, 1);
                byte[] b = new byte[n];
                voll(b, n);
                if (art[0] == 1) b = auspacken(b);
                if (!zu.get()) horcher.nachricht(this, new String(b, StandardCharsets.UTF_8));
            }
        } catch (Exception e) { /* Verbindung weg oder Unsinn empfangen */ }
        schliessen();
    }

    private void schreiben() {
        try {
            DataOutputStream d = new DataOutputStream(aus);
            while (!zu.get()) {
                byte[] b = post.poll(TAKT, TimeUnit.MILLISECONDS);
                if (b == null) b = LEBT;
                if (b.length == 0) {
                    d.writeInt(0);
                } else {
                    boolean packen = b.length > 1000;
                    if (packen) b = einpacken(b);
                    byte[] ganz = new byte[b.length + 5];
                    ganz[0] = (byte) (b.length >>> 24);
                    ganz[1] = (byte) (b.length >>> 16);
                    ganz[2] = (byte) (b.length >>> 8);
                    ganz[3] = (byte) b.length;
                    ganz[4] = (byte) (packen ? 1 : 0);
                    System.arraycopy(b, 0, ganz, 5, b.length);
                    d.write(ganz);
                }
                d.flush();
            }
        } catch (Exception e) { /* Verbindung weg */ }
        schliessen();
    }

    private void wachen() {
        try {
            while (!zu.get()) {
                Thread.sleep(1000);
                if ((System.nanoTime() - gehoert) / 1_000_000 > STILLE) break;
            }
        } catch (InterruptedException e) { /* Ende */ }
        schliessen();
    }

    static byte[] einpacken(byte[] b) {
        Deflater d = new Deflater(Deflater.BEST_SPEED);
        d.setInput(b);
        d.finish();
        ByteArrayOutputStream o = new ByteArrayOutputStream(b.length / 3);
        byte[] p = new byte[8192];
        while (!d.finished()) o.write(p, 0, d.deflate(p));
        d.end();
        return o.toByteArray();
    }

    static byte[] auspacken(byte[] b) throws Exception {
        Inflater f = new Inflater();
        try {
            f.setInput(b);
            ByteArrayOutputStream o = new ByteArrayOutputStream(b.length * 4);
            byte[] p = new byte[8192];
            while (!f.finished()) {
                int n = f.inflate(p);
                if (n == 0 && (f.needsInput() || f.needsDictionary())) throw new IOException("Unvollständig");
                o.write(p, 0, n);
                if (o.size() > HOECHSTENS) throw new IOException("Nachricht zu groß");
            }
            return o.toByteArray();
        } finally {
            f.end();
        }
    }
}

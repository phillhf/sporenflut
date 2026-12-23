package io.github.phillhf.sporenflut;

import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.util.Random;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;

/** Prüft die Verbindung zwischen zwei Handys am Rechner, über echte Netzwerkverbindungen auf 127.0.0.1. */
public final class LeitungTest {
    static final class Ohr implements Leitung.Horcher {
        final BlockingQueue<String> da = new ArrayBlockingQueue<>(10000);
        final BlockingQueue<Integer> zu = new ArrayBlockingQueue<>(10);

        public void nachricht(Leitung l, String t) { da.add(t); }

        public void zu(Leitung l) { zu.add(l.nr); }
    }

    static void gilt(boolean b, String was) {
        if (!b) throw new AssertionError(was);
    }

    static Socket[] paar() throws IOException {
        try (ServerSocket s = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            Socket a = new Socket(s.getInetAddress(), s.getLocalPort());
            return new Socket[]{a, s.accept()};
        }
    }

    static Leitung auf(int nr, Socket s, Ohr o) throws IOException {
        Leitung l = new Leitung(nr, s.getInputStream(), s.getOutputStream(), s, o);
        l.start();
        return l;
    }

    public static void main(String[] args) throws Exception {
        Ohr a = new Ohr(), b = new Ohr();
        Socket[] p = paar();
        Leitung x = auf(1, p[0], a), y = auf(2, p[1], b);
        Random r = new Random(5);
        String[] texte = new String[300];
        for (int i = 0; i < texte.length; i++) {
            StringBuilder s = new StringBuilder("{\"nr\":" + i + ",\"ä€😀\":\"");
            for (int n = i % 50 == 0 ? 400000 : r.nextInt(3000); n > 0; n--) s.append((char) ('a' + r.nextInt(26)));
            texte[i] = s + "\"}";
        }
        for (String t : texte) x.senden(t);
        for (String t : texte) gilt(t.equals(b.da.poll(5, TimeUnit.SECONDS)), "Reihenfolge und Inhalt");
        y.senden("zurück");
        gilt("zurück".equals(a.da.poll(2, TimeUnit.SECONDS)), "Gegenrichtung");
        // Stille Leitung bleibt durch Lebenszeichen offen; eine tote fällt auf
        Ohr c = new Ohr();
        Socket[] tot = paar();
        auf(3, tot[0], c);
        long t0 = System.nanoTime();
        gilt(Integer.valueOf(3).equals(c.zu.poll(12, TimeUnit.SECONDS)), "tote Leitung erkannt");
        gilt((System.nanoTime() - t0) / 1_000_000 > 7000, "nicht zu früh");
        gilt(a.zu.isEmpty() && b.zu.isEmpty(), "Lebenszeichen halten die Leitung offen");
        // Letzte Nachricht kommt vor dem Auflegen an, beide Seiten erfahren das Ende genau einmal
        x.senden("tschüss");
        x.auslaufen();
        gilt("tschüss".equals(b.da.poll(2, TimeUnit.SECONDS)), "Abschied");
        gilt(b.zu.poll(3, TimeUnit.SECONDS) != null && a.zu.poll(3, TimeUnit.SECONDS) != null, "Ende gemeldet");
        Thread.sleep(300);
        gilt(a.zu.isEmpty() && b.zu.isEmpty(), "nur einmal");
        // Unsinn: riesige Länge und gepackte Bombe schließen nur die Leitung
        byte[] bombe = Leitung.einpacken(new byte[Leitung.HOECHSTENS + 100000]);
        byte[] kopf = {(byte) (bombe.length >>> 24), (byte) (bombe.length >>> 16), (byte) (bombe.length >>> 8), (byte) bombe.length, 1};
        for (byte[][] m : new byte[][][]{{{127, 0, 0, 0}}, {kopf, bombe}}) {
            Ohr o = new Ohr();
            Socket[] q = paar();
            auf(4, q[0], o);
            for (byte[] teil : m) q[1].getOutputStream().write(teil);
            gilt(o.zu.poll(3, TimeUnit.SECONDS) != null && o.da.isEmpty(), "Unsinn abgewiesen");
            q[1].close();
        }
        tot[1].close();
        System.out.println("Leitung in Ordnung");
    }
}

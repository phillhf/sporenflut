package io.github.phillhf.sporenflut;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothClass;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.io.Closeable;
import java.io.IOException;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Funk für den Mehrspieler: verbindet Handys direkt über Bluetooth oder das örtliche WLAN, ohne Server.
 * Das Spiel ruft die Methoden aus der Oberfläche auf und bekommt Antworten über window.funk(was, a, b).
 */
@SuppressLint("MissingPermission") // Berechtigungen fragt erlauben() ab, ein Entzug kommt als SecurityException an
final class Funk implements Leitung.Horcher {
    private static final UUID DIENST = UUID.fromString("7f4b1c5e-2d0a-4c53-9a3e-51a9d6e0b7c4");
    private static final int PORT = 47653, ANFRAGE_RECHT = 71, ANFRAGE_SICHTBAR = 72, ANFRAGE_AN = 73;
    private static final String FRAGE = "IslandGenerals?", ANTWORT = "IslandGenerals!";

    private final Activity app;
    private final WebView web;
    private final Map<Integer, Leitung> leitungen = new ConcurrentHashMap<>();
    private final List<Closeable> offen = Collections.synchronizedList(new ArrayList<>());
    private final Map<String, Network> wege = new ConcurrentHashMap<>();
    private int naechste = 1;
    private volatile int lauf; // steigt bei jedem Ende, alte Fäden hören dann auf
    private String frage = "";
    private BroadcastReceiver sucher;
    private WifiManager.MulticastLock sperre;

    Funk(Activity app, WebView web) {
        this.app = app;
        this.web = web;
    }

    // ---------- Aus der Oberfläche ----------
    @JavascriptInterface
    public void erlauben(String was) {
        app.runOnUiThread(() -> {
            List<String> fehlt = new ArrayList<>();
            for (String p : rechte(was)) if (app.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) fehlt.add(p);
            frage = was;
            if (fehlt.isEmpty()) melden("erlaubt", was, "ja");
            else app.requestPermissions(fehlt.toArray(new String[0]), ANFRAGE_RECHT);
        });
    }

    @JavascriptInterface
    public void oeffnen(String was, String name) {
        app.runOnUiThread(() -> {
            beenden();
            wachBleiben(true);
            if (was.equals("wlan")) {
                wlanOeffnen(name);
                return;
            }
            if (adapter() == null) {
                melden("fehler", "kein-bluetooth", "");
                return;
            }
            try { // schaltet Bluetooth bei Bedarf gleich mit ein
                app.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_DISCOVERABLE)
                        .putExtra(BluetoothAdapter.EXTRA_DISCOVERABLE_DURATION, 300), ANFRAGE_SICHTBAR);
            } catch (RuntimeException e) {
                bluetoothOeffnen();
            }
        });
    }

    @JavascriptInterface
    public void suchen(String was) {
        app.runOnUiThread(() -> {
            beenden();
            if (was.equals("wlan")) {
                wlanSuchen();
                return;
            }
            BluetoothAdapter a = adapter();
            if (a == null) {
                melden("fehler", "kein-bluetooth", "");
                return;
            }
            try {
                if (a.isEnabled()) bluetoothSuchen();
                else app.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), ANFRAGE_AN);
            } catch (RuntimeException e) {
                melden("fehler", "bluetooth-aus", "");
            }
        });
    }

    @JavascriptInterface
    public void verbinden(String was, String ziel) {
        app.runOnUiThread(() -> {
            Network weg = wege.get(ziel);
            beenden();
            wachBleiben(true);
            int l = lauf;
            faden(() -> {
                Closeable dose = null;
                try {
                    if (was.equals("wlan")) {
                        String[] t = ziel.split(":");
                        List<Network> alle = netze(); // nach einer Unterbrechung kann das WLAN ein neues Netz sein
                        if (alle.remove(weg)) alle.add(0, weg);
                        Socket s = null;
                        for (int i = 0; s == null; i++) {
                            Network n = alle.get(i);
                            try {
                                Socket k = n == null ? new Socket() : n.getSocketFactory().createSocket();
                                dose = k;
                                merken(k, l);
                                k.connect(new InetSocketAddress(InetAddress.getByName(t[0]), Integer.parseInt(t[1])), 4000);
                                s = k;
                            } catch (IOException e) {
                                schliessen(dose);
                                if (i == alle.size() - 1 || l != lauf) throw e;
                            }
                        }
                        s.setTcpNoDelay(true);
                        aufnehmen(l, new Leitung(0, s.getInputStream(), s.getOutputStream(), s, this));
                    } else {
                        BluetoothSocket s = adapter().getRemoteDevice(ziel).createInsecureRfcommSocketToServiceRecord(DIENST);
                        dose = s;
                        merken(s, l);
                        s.connect();
                        aufnehmen(l, new Leitung(0, s.getInputStream(), s.getOutputStream(), s, this));
                    }
                } catch (Exception e) {
                    schliessen(dose);
                    if (l == lauf) melden("fehler", "nicht-erreicht", "");
                }
            });
        });
    }

    @JavascriptInterface
    public void senden(int an, String text) {
        Leitung l = leitungen.get(an);
        if (l != null) l.senden(text);
    }

    @JavascriptInterface
    public void trennen(int an) {
        Leitung l = leitungen.get(an);
        if (l != null) l.auslaufen();
    }

    @JavascriptInterface
    public void schluss() {
        app.runOnUiThread(() -> {
            beenden();
            wachBleiben(false);
        });
    }

    // ---------- Antworten von Android ----------
    void rechteAntwort(int anfrage, int[] ja) {
        if (anfrage != ANFRAGE_RECHT) return;
        boolean alle = ja.length > 0;
        for (int j : ja) alle &= j == PackageManager.PERMISSION_GRANTED;
        melden("erlaubt", frage, alle ? "ja" : "nein");
    }

    void antwort(int anfrage) {
        if (anfrage != ANFRAGE_SICHTBAR && anfrage != ANFRAGE_AN) return;
        BluetoothAdapter a = adapter();
        if (a == null || !a.isEnabled()) melden("fehler", "bluetooth-aus", "");
        else if (anfrage == ANFRAGE_SICHTBAR) bluetoothOeffnen();
        else bluetoothSuchen();
    }

    void ende() {
        beenden();
    }

    // ---------- Gemeinsames ----------
    private static List<String> rechte(String was) {
        List<String> r = new ArrayList<>();
        if (was.equals("wlan")) {
            if (Build.VERSION.SDK_INT >= 37) r.add(Manifest.permission.ACCESS_LOCAL_NETWORK);
        } else if (Build.VERSION.SDK_INT >= 31) {
            r.add(Manifest.permission.BLUETOOTH_CONNECT);
            r.add(Manifest.permission.BLUETOOTH_SCAN);
            r.add(Manifest.permission.BLUETOOTH_ADVERTISE);
        }
        return r;
    }

    private void melden(String was, String a, String b) {
        String ruf = "window.funk&&funk(" + JSONObject.quote(was) + "," + JSONObject.quote(a) + "," + JSONObject.quote(b) + ")";
        web.post(() -> web.evaluateJavascript(ruf, null));
    }

    private void wachBleiben(boolean an) {
        if (an) app.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else app.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private static void faden(Runnable r) {
        Thread t = new Thread(r, "funk");
        t.setDaemon(true);
        t.start();
    }

    private static void schliessen(Closeable c) {
        try {
            if (c != null) c.close();
        } catch (IOException e) { /* ist schon zu */ }
    }

    /** Damit ein Ende auch das beendet, was gerade erst aufgeht. */
    private void merken(Closeable c, int l) throws IOException {
        offen.add(c);
        if (l != lauf) {
            c.close();
            throw new IOException("beendet");
        }
    }

    private void beenden() {
        lauf++;
        if (sucher != null) {
            try {
                app.unregisterReceiver(sucher);
                adapter().cancelDiscovery();
            } catch (RuntimeException e) { /* Bluetooth ist aus oder entzogen */ }
            sucher = null;
        }
        if (sperre != null && sperre.isHeld()) sperre.release();
        sperre = null;
        List<Leitung> alte = new ArrayList<>(leitungen.values());
        leitungen.clear();
        for (Leitung l : alte) l.auslaufen();
        List<Closeable> zu;
        synchronized (offen) {
            zu = new ArrayList<>(offen);
            offen.clear();
        }
        faden(() -> { // Verbindungen dürfen ihre letzte Nachricht noch loswerden
            for (Closeable c : zu) if (c instanceof ServerSocket || c instanceof BluetoothServerSocket || c instanceof DatagramSocket) schliessen(c);
            if (alte.isEmpty()) for (Closeable c : zu) schliessen(c);
        });
    }

    private synchronized int nummer() {
        return naechste++;
    }

    private void aufnehmen(int l, Leitung leitung) {
        if (l != lauf) {
            leitung.schliessen();
            return;
        }
        leitungen.put(leitung.nr, leitung);
        melden("verbunden", String.valueOf(leitung.nr), "");
        leitung.start();
    }

    @Override
    public void nachricht(Leitung l, String text) {
        if (leitungen.get(l.nr) == l) melden("nachricht", String.valueOf(l.nr), text);
    }

    @Override
    public void zu(Leitung l) {
        if (leitungen.remove(l.nr, l)) melden("getrennt", String.valueOf(l.nr), "");
    }

    // ---------- Bluetooth ----------
    private BluetoothAdapter adapter() {
        BluetoothManager m = app.getSystemService(BluetoothManager.class);
        return m == null ? null : m.getAdapter();
    }

    private void bluetoothOeffnen() {
        int l = lauf;
        faden(() -> {
            try {
                BluetoothServerSocket s = adapter().listenUsingInsecureRfcommWithServiceRecord("Island Generals", DIENST);
                merken(s, l);
                String name = adapter().getName();
                melden("offen", name == null ? "" : name, "");
                while (l == lauf) {
                    BluetoothSocket k = s.accept();
                    offen.add(k);
                    aufnehmen(l, new Leitung(nummer(), k.getInputStream(), k.getOutputStream(), k, this));
                }
            } catch (Exception e) {
                if (l == lauf) melden("fehler", "oeffnen", "");
            }
        });
    }

    private void bluetoothSuchen() {
        try {
            BluetoothAdapter a = adapter();
            for (BluetoothDevice d : a.getBondedDevices()) gefunden(d);
            if (Build.VERSION.SDK_INT < 31) { // Suchen bräuchte hier den Standort, darauf verzichtet das Spiel
                melden("nur-gekoppelte", "", "");
                return;
            }
            sucher = new BroadcastReceiver() {
                @Override
                @SuppressWarnings("deprecation")
                public void onReceive(Context c, Intent i) {
                    if (BluetoothDevice.ACTION_FOUND.equals(i.getAction())) {
                        BluetoothDevice d = i.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                        if (d != null) gefunden(d);
                    } else if (sucher == this) {
                        try {
                            adapter().startDiscovery(); // weitersuchen, bis jemand gewählt ist
                        } catch (RuntimeException e) { /* Bluetooth wurde ausgeschaltet */ }
                    }
                }
            };
            IntentFilter f = new IntentFilter(BluetoothDevice.ACTION_FOUND);
            f.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED);
            if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(sucher, f, Context.RECEIVER_EXPORTED); // kommt vom Bluetooth-Dienst, nicht vom System selbst
            else app.registerReceiver(sucher, f);
            a.startDiscovery();
        } catch (RuntimeException e) {
            melden("fehler", "suchen", "");
        }
    }

    private void gefunden(BluetoothDevice d) {
        try {
            BluetoothClass k = d.getBluetoothClass();
            int art = k == null ? BluetoothClass.Device.Major.UNCATEGORIZED : k.getMajorDeviceClass();
            String name = d.getName();
            if (name != null && (art == BluetoothClass.Device.Major.PHONE || art == BluetoothClass.Device.Major.COMPUTER)) melden("gefunden", d.getAddress(), name);
        } catch (RuntimeException e) { /* Berechtigung fehlt */ }
    }

    // ---------- WLAN ----------
    /** Alle WLAN-Netze. Ohne sie nähme Android bei WLAN ohne Internet (Hotspot) die mobilen Daten. */
    @SuppressWarnings("deprecation")
    private List<Network> netze() {
        List<Network> r = new ArrayList<>();
        r.add(null); // der gewöhnliche Weg, auch für den eigenen Hotspot
        ConnectivityManager c = app.getSystemService(ConnectivityManager.class);
        for (Network n : c.getAllNetworks()) {
            NetworkCapabilities k = c.getNetworkCapabilities(n);
            if (k != null && k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) && !k.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) r.add(n);
        }
        return r;
    }

    private void lauschen() {
        WifiManager w = app.getApplicationContext().getSystemService(WifiManager.class);
        if (w == null) return;
        sperre = w.createMulticastLock("mehrspieler");
        sperre.setReferenceCounted(false);
        sperre.acquire();
    }

    private void wlanOeffnen(String name) {
        int l = lauf;
        lauschen();
        faden(() -> {
            try {
                ServerSocket s = new ServerSocket(0);
                merken(s, l);
                for (Network n : netze()) faden(() -> antworten(l, n, s.getLocalPort(), name));
                melden("offen", "", "");
                while (l == lauf) {
                    Socket k = s.accept();
                    k.setTcpNoDelay(true);
                    offen.add(k);
                    aufnehmen(l, new Leitung(nummer(), k.getInputStream(), k.getOutputStream(), k, this));
                }
            } catch (Exception e) {
                if (l == lauf) melden("fehler", "oeffnen", "");
            }
        });
    }

    private void antworten(int l, Network n, int port, String name) {
        try (DatagramSocket d = new DatagramSocket(null)) {
            merken(d, l);
            d.setReuseAddress(true);
            d.bind(new InetSocketAddress(PORT));
            if (n != null) n.bindSocket(d);
            byte[] antwort = (ANTWORT + port + ":" + name).getBytes(StandardCharsets.UTF_8), p = new byte[256];
            while (l == lauf) {
                DatagramPacket q = new DatagramPacket(p, p.length);
                d.receive(q);
                if (!FRAGE.equals(new String(p, 0, q.getLength(), StandardCharsets.UTF_8))) continue;
                try {
                    d.send(new DatagramPacket(antwort, antwort.length, q.getSocketAddress()));
                } catch (IOException e) { /* über diesen Weg nicht erreichbar, der andere antwortet */ }
            }
        } catch (IOException | RuntimeException e) { /* Netz weg oder beendet */ }
    }

    private void wlanSuchen() {
        int l = lauf;
        wege.clear();
        lauschen();
        faden(() -> {
            for (Network n : netze()) {
                try {
                    DatagramSocket d = new DatagramSocket();
                    merken(d, l);
                    d.setBroadcast(true);
                    if (n != null) n.bindSocket(d);
                    faden(() -> rufen(l, d));
                    faden(() -> hoeren(l, d, n));
                } catch (IOException | RuntimeException e) { /* dieser Weg geht nicht */ }
            }
        });
    }

    private void rufen(int l, DatagramSocket d) {
        byte[] f = FRAGE.getBytes(StandardCharsets.UTF_8);
        while (l == lauf) {
            try {
                List<InetAddress> ziele = new ArrayList<>();
                for (NetworkInterface i : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                    if (!i.isUp() || i.isLoopback()) continue;
                    for (InterfaceAddress a : i.getInterfaceAddresses()) if (a.getBroadcast() != null) ziele.add(a.getBroadcast());
                }
                ziele.add(InetAddress.getByName("255.255.255.255"));
                for (InetAddress z : ziele) {
                    try {
                        d.send(new DatagramPacket(f, f.length, z, PORT));
                    } catch (IOException e) { /* nächstes Ziel */ }
                }
            } catch (IOException | RuntimeException e) { /* gleich noch einmal */ }
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {
                return;
            }
        }
    }

    private void hoeren(int l, DatagramSocket d, Network n) {
        byte[] p = new byte[256];
        while (l == lauf) {
            try {
                DatagramPacket q = new DatagramPacket(p, p.length);
                d.receive(q);
                String t = new String(p, 0, q.getLength(), StandardCharsets.UTF_8);
                int k = t.indexOf(':');
                if (!t.startsWith(ANTWORT) || k < 0) continue;
                String ziel = q.getAddress().getHostAddress() + ":" + Integer.parseInt(t.substring(ANTWORT.length(), k));
                if (n != null) wege.put(ziel, n);
                melden("gefunden", ziel, t.substring(k + 1));
            } catch (NumberFormatException e) { /* keine Antwort von uns */
            } catch (IOException e) {
                if (d.isClosed()) return;
            }
        }
    }
}

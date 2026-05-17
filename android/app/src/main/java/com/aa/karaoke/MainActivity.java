package com.aa.karaoke;

import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import android.util.Log;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothSocket;
import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;
import java.io.IOException;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private BluetoothAdapter bluetoothAdapter;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        bluetoothAdapter = BluetoothAdapter.getDefaultAdapter();

        // Register 'AndroidPrint' interface for JavaScript
        WebView webView = getBridge().getWebView();
        webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
        webView.addJavascriptInterface(new Object() {

            @JavascriptInterface
            public boolean checkPermissions() {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
                    return androidx.core.content.ContextCompat.checkSelfPermission(MainActivity.this,
                            android.Manifest.permission.BLUETOOTH_CONNECT) == android.content.pm.PackageManager.PERMISSION_GRANTED
                            &&
                            androidx.core.content.ContextCompat.checkSelfPermission(MainActivity.this,
                                    android.Manifest.permission.BLUETOOTH_SCAN) == android.content.pm.PackageManager.PERMISSION_GRANTED;
                } else {
                    return androidx.core.content.ContextCompat.checkSelfPermission(MainActivity.this,
                            android.Manifest.permission.BLUETOOTH) == android.content.pm.PackageManager.PERMISSION_GRANTED;
                }
            }

            @JavascriptInterface
            public void requestPermissions() {
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S) {
                    androidx.core.app.ActivityCompat.requestPermissions(MainActivity.this, new String[] {
                            android.Manifest.permission.BLUETOOTH_CONNECT,
                            android.Manifest.permission.BLUETOOTH_SCAN
                    }, 1);
                } else {
                    androidx.core.app.ActivityCompat.requestPermissions(MainActivity.this, new String[] {
                            android.Manifest.permission.BLUETOOTH,
                            android.Manifest.permission.BLUETOOTH_ADMIN,
                            android.Manifest.permission.ACCESS_FINE_LOCATION
                    }, 1);
                }
            }

            @JavascriptInterface
            public String getBondedDevices() {
                if (bluetoothAdapter == null)
                    return "[]";

                if (!checkPermissions()) {
                    return "{\"error\": \"PERMISSION_MISSING\"}";
                }

                try {
                    Set<BluetoothDevice> pairedDevices = bluetoothAdapter.getBondedDevices();
                    JSONArray jsonArray = new JSONArray();
                    if (pairedDevices.size() > 0) {
                        for (BluetoothDevice device : pairedDevices) {
                            JSONObject jsonObject = new JSONObject();
                            jsonObject.put("name", device.getName());
                            jsonObject.put("address", device.getAddress());
                            jsonArray.put(jsonObject);
                        }
                    }
                    return jsonArray.toString();
                } catch (SecurityException e) {
                    Log.e("AndroidPrint", "Permission denied", e);
                    return "{\"error\": \"PERMISSION_DENIED_EXCEPTION\"}";
                } catch (Exception e) {
                    Log.e("AndroidPrint", "Error getting devices", e);
                    return "[]";
                }
            }

            @JavascriptInterface
            public void printBase64(String macAddress, String base64) {
                Log.d("AndroidPrint", "Print req to " + macAddress + " (" + base64.length() + " chars)");

                new Thread(() -> {
                    BluetoothSocket socket = null;
                    try {
                        BluetoothDevice device = bluetoothAdapter.getRemoteDevice(macAddress);
                        // Standard UUID for SPP (Serial Port Profile)
                        UUID uuid = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");

                        try {
                            // secure vs insecure? try insecure for better compatibility
                            socket = device.createInsecureRfcommSocketToServiceRecord(uuid);
                        } catch (SecurityException e) {
                            Log.e("AndroidPrint", "Socket creation permission denied", e);
                            return;
                        }

                        try {
                            socket.connect();
                        } catch (SecurityException e) {
                            Log.e("AndroidPrint", "Socket connect permission denied", e);
                            return;
                        }

                        OutputStream outputStream = socket.getOutputStream();

                        // Decode Base64 to Bytes
                        byte[] decodeData = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
                        outputStream.write(decodeData);
                        outputStream.flush();

                        // Wait a bit to ensure data is sent before closing
                        Thread.sleep(1000);

                    } catch (Exception e) {
                        Log.e("AndroidPrint", "Print Error", e);
                    } finally {
                        if (socket != null) {
                            try {
                                socket.close();
                            } catch (IOException e) {
                                e.printStackTrace();
                            }
                        }
                    }
                }).start();
            }
        }, "AndroidPrint");
    }
}

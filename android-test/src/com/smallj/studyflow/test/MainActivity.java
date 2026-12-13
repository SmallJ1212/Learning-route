package com.smallj.studyflow.test;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int APP_PORT = 8765;
    private static final int REQUEST_EXPORT_BACKUP = 1001;
    private static final int REQUEST_IMPORT_BACKUP = 1002;
    private WebView webView;
    private AssetServer assetServer;
    private String pendingExportContent;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().setStatusBarColor(Color.rgb(9, 13, 20));
        getWindow().setNavigationBarColor(Color.rgb(7, 10, 17));
        getWindow().getDecorView().setBackgroundColor(Color.rgb(7, 10, 17));
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        );

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(Color.rgb(7, 10, 17));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                return !("127.0.0.1".equals(host) || "localhost".equals(host));
            }
        });

        webView.addJavascriptInterface(new BackupBridge(), "AndroidBackup");
        WebView.setWebContentsDebuggingEnabled(true);
        setContentView(webView);

        try {
            android.util.Log.d("StudyFlowAsset", "root assets=" + java.util.Arrays.toString(getAssets().list("")));
            android.util.Log.d("StudyFlowAsset", "www assets=" + java.util.Arrays.toString(getAssets().list("www")));
            assetServer = new AssetServer(getAssets(), APP_PORT);
            assetServer.start();
            webView.loadUrl("http://127.0.0.1:" + APP_PORT + "/index.html");
        } catch (IOException error) {
            showError("无法启动本地资源服务。\n" + error.getMessage());
        }
    }

    private void showError(String message) {
        TextView errorView = new TextView(this);
        errorView.setText(message);
        errorView.setTextColor(Color.rgb(180, 35, 24));
        errorView.setTextSize(16);
        errorView.setPadding(32, 32, 32, 32);
        setContentView(errorView);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
            return;
        }

        super.onBackPressed();
    }

    private final class BackupBridge {
        @JavascriptInterface
        public void exportBackup(String fileName, String content) {
            runOnUiThread(() -> {
                pendingExportContent = content;

                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, fileName);
                startActivityForResult(intent, REQUEST_EXPORT_BACKUP);
            });
        }

        @JavascriptInterface
        public void importBackup() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                startActivityForResult(intent, REQUEST_IMPORT_BACKUP);
            });
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQUEST_EXPORT_BACKUP) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                Uri uri = data.getData();

                try (OutputStream output = getContentResolver().openOutputStream(uri)) {
                    if (output == null || pendingExportContent == null) {
                        throw new IOException("无法打开目标文件");
                    }

                    output.write(pendingExportContent.getBytes(StandardCharsets.UTF_8));
                    Toast.makeText(this, "备份已保存", Toast.LENGTH_SHORT).show();
                } catch (IOException error) {
                    Toast.makeText(this, "备份保存失败", Toast.LENGTH_SHORT).show();
                } finally {
                    pendingExportContent = null;
                }
            }

            return;
        }

        if (requestCode == REQUEST_IMPORT_BACKUP) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                webView.post(() -> webView.evaluateJavascript(
                        "window.__studyFlowBackupCallback && window.__studyFlowBackupCallback(null);",
                        null
                ));
                return;
            }

            try (InputStream input = getContentResolver().openInputStream(data.getData())) {
                if (input == null) {
                    throw new IOException("无法读取备份文件");
                }

                String text = new String(readStream(input), StandardCharsets.UTF_8);
                webView.post(() -> webView.evaluateJavascript(
                        "window.__studyFlowBackupCallback && window.__studyFlowBackupCallback("
                                + JSONObject.quote(text)
                                + ");",
                        null
                ));
            } catch (IOException error) {
                Toast.makeText(this, "读取备份失败", Toast.LENGTH_SHORT).show();
                webView.post(() -> webView.evaluateJavascript(
                        "window.__studyFlowBackupCallback && window.__studyFlowBackupCallback(null);",
                        null
                ));
            }
        }
    }

    private static byte[] readStream(InputStream input) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int read;

        while ((read = input.read(buffer)) != -1) {
            output.write(buffer, 0, read);
        }

        return output.toByteArray();
    }

    @Override
    protected void onDestroy() {
        if (assetServer != null) {
            assetServer.stop();
        }

        if (webView != null) {
            webView.destroy();
            webView = null;
        }

        super.onDestroy();
    }

    /**
     * Minimal loopback HTTP server for bundled assets. A fixed origin keeps
     * localStorage stable across app restarts, and serving real JavaScript MIME
     * types keeps ES Modules working inside WebView.
     */
    private static final class AssetServer {
        private final android.content.res.AssetManager assets;
        private final int port;
        private final ExecutorService executor = Executors.newCachedThreadPool(runnable -> {
            Thread thread = new Thread(runnable, "studyflow-asset");
            thread.setDaemon(true);
            return thread;
        });
        private volatile boolean running = true;
        private ServerSocket serverSocket;
        private Thread acceptThread;

        AssetServer(android.content.res.AssetManager assets, int port) {
            this.assets = assets;
            this.port = port;
        }

        void start() throws IOException {
            serverSocket = new ServerSocket(port, 50, InetAddress.getByName("127.0.0.1"));
            acceptThread = new Thread(this::acceptLoop, "studyflow-asset-accept");
            acceptThread.setDaemon(true);
            acceptThread.start();
        }

        private void acceptLoop() {
            while (running) {
                try {
                    Socket socket = serverSocket.accept();
                    executor.execute(() -> handle(socket));
                } catch (IOException error) {
                    if (running) {
                        error.printStackTrace();
                    }
                }
            }
        }

        private void handle(Socket socket) {
            try (Socket client = socket) {
                BufferedReader reader = new BufferedReader(
                        new InputStreamReader(client.getInputStream(), StandardCharsets.US_ASCII)
                );
                String requestLine = reader.readLine();

                if (requestLine == null || requestLine.isEmpty()) {
                    return;
                }

                String[] parts = requestLine.split(" ");
                String rawPath = parts.length > 1 ? parts[1] : "/";
                int queryIndex = rawPath.indexOf('?');

                if (queryIndex >= 0) {
                    rawPath = rawPath.substring(0, queryIndex);
                }

                String path = URLDecoder.decode(rawPath, "UTF-8");

                if (path.equals("/")) {
                    path = "/index.html";
                }

                if (path.contains("..")) {
                    writeResponse(client.getOutputStream(), 400, "text/plain", "Bad request".getBytes(StandardCharsets.UTF_8));
                    return;
                }

                String assetPath = "www" + path;
                byte[] body;

                android.util.Log.d("StudyFlowAsset", "request=" + rawPath + " asset=" + assetPath);

                try (InputStream input = assets.open(assetPath)) {
                    body = readAll(input);
                } catch (IOException missing) {
                    android.util.Log.e("StudyFlowAsset", "missing=" + assetPath, missing);
                    writeResponse(client.getOutputStream(), 404, "text/plain", "Not found".getBytes(StandardCharsets.UTF_8));
                    return;
                }

                writeResponse(client.getOutputStream(), 200, mimeType(path), body);
            } catch (IOException error) {
                error.printStackTrace();
            }
        }

        private static byte[] readAll(InputStream input) throws IOException {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int read;

            while ((read = input.read(buffer)) != -1) {
                output.write(buffer, 0, read);
            }

            return output.toByteArray();
        }

        private static String mimeType(String path) {
            if (path.endsWith(".html")) return "text/html; charset=utf-8";
            if (path.endsWith(".css")) return "text/css; charset=utf-8";
            if (path.endsWith(".js")) return "text/javascript; charset=utf-8";
            if (path.endsWith(".json")) return "application/json; charset=utf-8";
            if (path.endsWith(".svg")) return "image/svg+xml; charset=utf-8";
            if (path.endsWith(".ico")) return "image/x-icon";
            if (path.endsWith(".png")) return "image/png";
            return "application/octet-stream";
        }

        private static void writeResponse(
                OutputStream output,
                int status,
                String contentType,
                byte[] body
        ) throws IOException {
            String reason = status == 200 ? "OK" : status == 404 ? "Not Found" : "Bad Request";
            String headers = "HTTP/1.1 " + status + " " + reason + "\r\n"
                    + "Content-Type: " + contentType + "\r\n"
                    + "Content-Length: " + body.length + "\r\n"
                    + "Cache-Control: no-store\r\n"
                    + "X-Content-Type-Options: nosniff\r\n"
                    + "Connection: close\r\n"
                    + "\r\n";

            BufferedOutputStream buffered = new BufferedOutputStream(output);
            buffered.write(headers.getBytes(StandardCharsets.US_ASCII));
            buffered.write(body);
            buffered.flush();
        }

        void stop() {
            running = false;

            try {
                if (serverSocket != null) {
                    serverSocket.close();
                }
            } catch (IOException ignored) {
                // Already closed.
            }

            executor.shutdownNow();
        }
    }
}

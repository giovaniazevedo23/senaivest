package br.com.senaivest.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Mantém referência ativa até a impressão finalizar (evita coleta pelo GC)
    private WebView pendingPrintWebView;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setVerticalScrollBarEnabled(true);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setOverScrollMode(WebView.OVER_SCROLL_IF_CONTENT_SCROLLS);
            webView.setNestedScrollingEnabled(true);
            webView.addJavascriptInterface(
                new SenaiVestAndroidBridge(),
                "SenaiVestAndroid"
            );
        }
    }

    private class SenaiVestAndroidBridge {

        @JavascriptInterface
        public void printHtml(final String htmlContent, final String jobName) {
            final String safeJobName = (jobName == null || jobName.trim().isEmpty())
                ? "SenaiVest_Documento"
                : jobName.trim();

            runOnUiThread(() -> {
                WebView webView = new WebView(MainActivity.this);
                webView.getSettings().setJavaScriptEnabled(true);
                webView.getSettings().setLoadWithOverviewMode(true);
                webView.getSettings().setUseWideViewPort(true);

                webView.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                        return false;
                    }

                    @Override
                    public void onPageFinished(WebView view, String url) {
                        createWebPrintJob(view, safeJobName);
                        pendingPrintWebView = null;
                    }
                });

                pendingPrintWebView = webView;
                webView.loadDataWithBaseURL(
                    "https://localhost/",
                    htmlContent,
                    "text/html",
                    "UTF-8",
                    null
                );
            });
        }

        @JavascriptInterface
        public void printCurrentPage(final String jobName) {
            final String safeJobName = (jobName == null || jobName.trim().isEmpty())
                ? "SenaiVest"
                : jobName.trim();

            runOnUiThread(() -> {
                if (bridge != null && bridge.getWebView() != null) {
                    createWebPrintJob(bridge.getWebView(), safeJobName);
                }
            });
        }

        @JavascriptInterface
        public void openExternalUrl(final String url) {
            if (url == null || url.trim().isEmpty()) return;
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception ignored) {
                }
            });
        }
    }

    private void createWebPrintJob(WebView webView, String jobName) {
        PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
        if (printManager == null) return;

        PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(jobName);
        PrintAttributes attributes = new PrintAttributes.Builder()
            .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .build();

        printManager.print(jobName, printAdapter, attributes);
    }
}

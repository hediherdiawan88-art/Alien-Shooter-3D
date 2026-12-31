package id.my.hediherdiawan.sectorzero;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.util.*;

public final class MainActivity extends Activity {
    private WebView game;
    private static final String HOST = "appassets.androidplatform.net";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(11,14,18));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings=game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled(false);
        game.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) { return !local(r.getUrl()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r) {
                Uri u=r.getUrl();
                if(!local(u)||!"GET".equals(r.getMethod()))return error(403,"Forbidden");
                String path=u.getPath();
                if(path==null||"/".equals(path))path="/index.html";
                if(path.contains("..")||path.contains("\\")||path.indexOf('\0')>=0)return error(403,"Forbidden");
                try {
                    String a="web"+path;
                    InputStream stream=getAssets().open(a,android.content.res.AssetManager.ACCESS_STREAMING);
                    String mime=mime(path);
                    Map<String,String> headers=new HashMap<>();
                    headers.put("Cache-Control","no-cache");headers.put("X-Content-Type-Options","nosniff");
                    return new WebResourceResponse(mime,mime.startsWith("text/")||mime.equals("application/javascript")?"UTF-8":null,200,"OK",headers,stream);
                }catch(IOException ex){return error(404,"Not Found");}
            }
        });
        game.setWebChromeClient(new WebChromeClient());
        // Only the packaged local origin is allowed to load; the bridge cannot read files,
        // contacts, permissions or network state. Its sole operation exits this game task.
        game.addJavascriptInterface(new ExitBridge(), "SectorZeroApp");
        setContentView(game);immersive();
        game.loadUrl("https://"+HOST+"/index.html");
    }
    public final class ExitBridge {
        @JavascriptInterface public void exitGame() {
            runOnUiThread(() -> {
                if (game==null || isFinishing()) return;
                String current=game.getUrl();
                if (current==null || !local(Uri.parse(current))) return;
                game.postDelayed(() -> {
                    if(!isFinishing()) finishAndRemoveTask();
                }, 120L);
            });
        }
    }
    private static boolean local(Uri u) {
        return "https".equals(u.getScheme())&&HOST.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);
    }
    private static String mime(String p) {
        if(p.endsWith(".html"))return "text/html";
        if(p.endsWith(".js")||p.endsWith(".mjs"))return "application/javascript";
        if(p.endsWith(".css"))return "text/css";
        if(p.endsWith(".mp3"))return "audio/mpeg";
        if(p.endsWith(".ogg"))return "audio/ogg";
        if(p.endsWith(".wasm"))return "application/wasm";
        if(p.endsWith(".glb"))return "model/gltf-binary";
        if(p.endsWith(".json")||p.endsWith(".gltf"))return "application/json";
        if(p.endsWith(".png"))return "image/png";
        if(p.endsWith(".jpg")||p.endsWith(".jpeg"))return "image/jpeg";
        if(p.endsWith(".svg"))return "image/svg+xml";
        return "application/octet-stream";
    }
    private static WebResourceResponse error(int code,String reason){
        return new WebResourceResponse("text/plain","UTF-8",code,reason,Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private void immersive(){
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY|View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN|View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
    @Override public void onWindowFocusChanged(boolean focused){super.onWindowFocusChanged(focused);if(focused)immersive();}
    @Override protected void onPause(){if(game!=null){game.evaluateJavascript("window.dispatchEvent(new Event('blur'))",null);game.onPause();game.pauseTimers();}super.onPause();}
    @Override protected void onResume(){super.onResume();if(game!=null){game.onResume();game.resumeTimers();}}
    @Override public void onBackPressed(){if(game!=null)game.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}))",null);}
    @Override protected void onDestroy(){if(game!=null){game.stopLoading();game.destroy();game=null;}super.onDestroy();}
}

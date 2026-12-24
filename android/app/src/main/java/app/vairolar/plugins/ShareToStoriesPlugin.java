/*
 * ShareToStoriesPlugin — plugin Capacitor (Android) para o share-to-stories do
 * Instagram ("Modelo 2": o Instagram COMPÕE as camadas, sem re-encodar o vídeo).
 *
 * ESTE ARQUIVO É REFERÊNCIA. Ele NÃO é compilado pelo Vite/web — o projeto
 * Android ainda não existe no repo (precisa de Android Studio para `npx cap add
 * android`). Depois de gerar o projeto, copie este arquivo para:
 *   android/app/src/main/java/app/vairolar/plugins/ShareToStoriesPlugin.java
 * e registre-o no MainActivity (ver helpful/capacitor-setup.md).
 *
 * Recebe a mídia de fundo (foto/vídeo) e o sticker (PNG transparente do template)
 * em base64, grava ambos no cacheDir, gera content:// URIs via o FileProvider que
 * o Capacitor já declara (authority ${applicationId}.fileprovider) e dispara o
 * Intent com.instagram.share.ADD_TO_STORY. O vídeo vai intacto.
 */
package app.vairolar.plugins;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

@CapacitorPlugin(name = "ShareToStories")
public class ShareToStoriesPlugin extends Plugin {

  @PluginMethod
  public void shareToInstagramStories(PluginCall call) {
    String backgroundBase64 = call.getString("backgroundBase64");
    String backgroundMime = call.getString("backgroundMime", "image/jpeg");
    String stickerBase64 = call.getString("stickerBase64");
    String appId = call.getString("appId", "");

    if (backgroundBase64 == null || stickerBase64 == null) {
      call.reject("backgroundBase64 e stickerBase64 são obrigatórios");
      return;
    }

    try {
      File cache = getContext().getCacheDir();
      String bgExt = backgroundMime != null && backgroundMime.startsWith("video") ? "mp4" : "jpg";
      File bgFile = writeBytes(new File(cache, "vr_bg." + bgExt), Base64.decode(backgroundBase64, Base64.DEFAULT));
      File stFile = writeBytes(new File(cache, "vr_sticker.png"), Base64.decode(stickerBase64, Base64.DEFAULT));

      String authority = getContext().getPackageName() + ".fileprovider";
      Uri bgUri = FileProvider.getUriForFile(getContext(), authority, bgFile);
      Uri stUri = FileProvider.getUriForFile(getContext(), authority, stFile);

      Intent intent = new Intent("com.instagram.share.ADD_TO_STORY");
      intent.setPackage("com.instagram.android");
      intent.setDataAndType(bgUri, backgroundMime);
      intent.putExtra("interactive_asset_uri", stUri);
      intent.putExtra("source_application", appId);
      intent.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);

      getContext().grantUriPermission("com.instagram.android", bgUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
      getContext().grantUriPermission("com.instagram.android", stUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);

      if (intent.resolveActivity(getContext().getPackageManager()) != null) {
        getActivity().startActivity(intent);
        call.resolve();
      } else {
        call.reject("Instagram não está instalado");
      }
    } catch (Exception e) {
      call.reject("Falha ao compartilhar: " + e.getMessage(), e);
    }
  }

  private File writeBytes(File file, byte[] data) throws Exception {
    try (FileOutputStream fos = new FileOutputStream(file)) {
      fos.write(data);
    }
    return file;
  }
}

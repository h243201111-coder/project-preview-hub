package app.lovable.quranreader;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import com.google.android.play.core.assetpacks.AssetPackState;
import com.google.android.play.core.assetpacks.model.AssetPackStatus;
import java.util.Collections;

@CapacitorPlugin(name = "RecitationAssets")
public class RecitationAssetsPlugin extends Plugin {
    private static final String PACK = "recitations";
    private AssetPackManager manager;
    @Override public void load() { manager = AssetPackManagerFactory.getInstance(getContext()); }
    private boolean resolveInstalled(PluginCall call) {
        AssetPackLocation location = manager.getPackLocation(PACK);
        if (location == null || location.assetsPath() == null) return false;
        JSObject result = new JSObject();
        result.put("status", "ready");
        result.put("progress", 100);
        result.put("assetsPath", location.assetsPath());
        call.resolve(result);
        return true;
    }
    @PluginMethod public void getState(PluginCall call) {
        if (resolveInstalled(call)) return;
        manager.getPackStates(Collections.singletonList(PACK)).addOnSuccessListener(states -> {
            if (resolveInstalled(call)) return;
            AssetPackState state = states.packStates().get(PACK);
            if (state == null) { call.reject("Asset pack unavailable"); return; }
            JSObject result = new JSObject();
            String status = "preparing";
            switch (state.status()) {
                case AssetPackStatus.NOT_INSTALLED: status = "missing"; break;
                case AssetPackStatus.FAILED:
                case AssetPackStatus.CANCELED: status = "error"; break;
                case AssetPackStatus.WAITING_FOR_WIFI: status = "wifi"; break;
                case AssetPackStatus.REQUIRES_USER_CONFIRMATION: status = "confirmation"; break;
            }
            result.put("status", status);
            result.put("progress", state.totalBytesToDownload() > 0
                ? Math.min(99, Math.round(100.0 * state.bytesDownloaded() / state.totalBytesToDownload())) : 0);
            result.put("errorCode", state.errorCode());
            call.resolve(result);
        }).addOnFailureListener(error -> call.reject("Asset state unavailable", error));
    }
    @PluginMethod public void start(PluginCall call) {
        if (resolveInstalled(call)) return;
        manager.fetch(Collections.singletonList(PACK))
            .addOnSuccessListener(states -> call.resolve())
            .addOnFailureListener(error -> call.reject("Preparation unavailable", error));
    }
    /** Frees the phone storage used by the fast-follow recitations; start() downloads them again. */
    @PluginMethod public void remove(PluginCall call) {
        manager.removePack(PACK)
            .addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Removal unavailable", error));
    }
    @PluginMethod public void confirm(PluginCall call) {
        getActivity().runOnUiThread(() -> manager.showConfirmationDialog(getActivity())
            .addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Confirmation unavailable", error)));
    }
}

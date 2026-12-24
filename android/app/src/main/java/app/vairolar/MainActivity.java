package app.vairolar;

import com.getcapacitor.BridgeActivity;
import app.vairolar.plugins.ShareToStoriesPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(ShareToStoriesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

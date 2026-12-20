package org.coasterhub.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Photos shared to Coaster Hub from the share sheet (2026-12-20).
        registerPlugin(ShareInPlugin.class);
        super.onCreate(savedInstanceState);
    }
}

package bg.kakvostava.test;

import android.content.Context;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONException;

/** Vibration of the book. It counts as media, so switching off touch feedback does not silence the fights. */
@CapacitorPlugin(name = "BookHaptics")
public class BookHapticsPlugin extends Plugin {

    @PluginMethod
    public void vibrate(PluginCall call) {
        JSArray timingList = call.getArray("timings");
        JSArray strengthList = call.getArray("strengths");
        Vibrator motor = motor();
        if (timingList == null || timingList.length() == 0 || motor == null || !motor.hasVibrator()) {
            call.resolve();
            return;
        }
        try {
            long[] timings = new long[timingList.length()];
            int[] strengths = new int[timings.length];
            for (int i = 0; i < timings.length; i++) {
                timings[i] = Math.max(0, timingList.getLong(i));
                int fallback = i % 2 == 0 ? 0 : 255;
                int asked = strengthList == null ? fallback : strengthList.optInt(i, fallback);
                strengths[i] = Math.max(0, Math.min(255, asked));
            }
            play(motor, timings, strengths);
            call.resolve();
        } catch (JSONException error) {
            call.reject("Bad vibration pattern", error);
        }
    }

    private Vibrator motor() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager manager = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return manager == null ? null : manager.getDefaultVibrator();
        }
        return (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
    }

    @SuppressWarnings("deprecation")
    private void play(Vibrator motor, long[] timings, int[] strengths) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            motor.vibrate(timings, -1);
            return;
        }
        VibrationEffect effect = motor.hasAmplitudeControl()
            ? VibrationEffect.createWaveform(timings, strengths, -1)
            : VibrationEffect.createWaveform(timings, -1);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            motor.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
            return;
        }
        motor.vibrate(effect, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).build());
    }
}

package ua.bsa.zirkovitesty;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Push-сповіщення: працюють і коли додаток закритий. Надсилає їх Apps Script через Firebase Cloud Messaging. */
public class PushService extends FirebaseMessagingService {
    static final String PREF = "zt";

    static void fetchToken(Context c) {
        try {
            if (FirebaseApp.getApps(c).isEmpty() && FirebaseApp.initializeApp(c) == null) return;   // Firebase ще не підключено
            FirebaseMessaging.getInstance().getToken().addOnSuccessListener(t -> save(c, t));
        } catch (Exception ignored) {}
    }

    static String token(Context c) { return c.getSharedPreferences(PREF, MODE_PRIVATE).getString("push", ""); }
    static void save(Context c, String t) { c.getSharedPreferences(PREF, MODE_PRIVATE).edit().putString("push", t).apply(); }

    @Override public void onNewToken(@NonNull String t) { save(this, t); }

    @Override public void onMessageReceived(@NonNull RemoteMessage m) {
        String title = m.getNotification() != null ? m.getNotification().getTitle() : m.getData().get("title");
        String body = m.getNotification() != null ? m.getNotification().getBody() : m.getData().get("body");
        if (title == null && body == null) return;
        PendingIntent pi = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            NotificationManagerCompat.from(this).notify((int) (System.currentTimeMillis() % 100000),
                    new NotificationCompat.Builder(this, "main").setSmallIcon(R.mipmap.ic_launcher)
                            .setContentTitle(title).setContentText(body).setAutoCancel(true).setContentIntent(pi).build());
        } catch (SecurityException ignored) {}   // дозвіл на сповіщення не надано
    }
}

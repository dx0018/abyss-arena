# Keep Capacitor core, bridge, plugins, and WebView JS interfaces intact under R8
-keep class com.getcapacitor.** { *; }
-keep class com.getcapacitor.community.admob.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.dx0018.abyssarena.** { *; }
-keep class com.google.android.gms.ads.** { *; }
-dontwarn org.apache.cordova.**
-dontwarn com.google.android.gms.ads.**

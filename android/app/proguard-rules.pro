# Keep Capacitor core, bridge, plugins, and WebView JS interfaces intact under R8
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin public class * { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.dx0018.abyssarena.** { *; }
-dontwarn org.apache.cordova.**

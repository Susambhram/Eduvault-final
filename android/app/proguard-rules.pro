# Keep Firebase and OkHttp models intact in release builds
-keepclassmembers class com.rrce.eduvault.data.** { *; }
-dontwarn okhttp3.**

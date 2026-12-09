-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keep class com.pocketledger.app.** { *; }
-keepattributes SourceFile,LineNumberTable

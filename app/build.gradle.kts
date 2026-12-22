plugins { id("com.android.application") }

android {
    namespace = "io.github.phillhf.sporenflut"
    compileSdk = 37
    defaultConfig {
        applicationId = "io.github.phillhf.sporenflut"
        minSdk = 26
        targetSdk = 37
        versionCode = 2
        versionName = "0.1.1"
    }
    buildTypes {
        release {
            // Vorerst mit dem Testschlüssel dieses Rechners signiert; für den Play Store nötig: eigener Schlüssel
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

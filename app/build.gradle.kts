plugins { id("com.android.application") }

android {
    namespace = "io.github.phillhf.sporenflut"
    compileSdk = 37
    defaultConfig {
        applicationId = "io.github.phillhf.sporenflut"
        minSdk = 26
        targetSdk = 37
        versionCode = 14
        versionName = "0.4.0-test1"
    }
    signingConfigs {
        val ordner = rootDir.resolve("../sporenflut-keys")
        if (ordner.resolve("sporenflut.jks").exists()) {
            create("release") {
                storeFile = ordner.resolve("sporenflut.jks")
                storePassword = ordner.resolve("passwort.txt").readText().trim()
                keyAlias = "sporenflut"
                keyPassword = storePassword
            }
        }
    }
    buildTypes {
        release {
            // Ohne den Schlüsselordner (liegt außerhalb des Repos) wird mit dem Testschlüssel signiert
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

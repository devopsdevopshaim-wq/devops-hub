plugins {
    id("com.android.application")
}

// signing: the upload key comes from the build machine (GitHub secrets); without it only the debug build is made
val ks: String? = System.getenv("ANDROID_KEYSTORE_FILE")

android {
    namespace = "com.framemagnets.optimus"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.framemagnets.optimus"
        minSdk = 24
        targetSdk = 36
        versionCode = (System.getenv("ANDROID_VERSION_CODE") ?: "1").toInt()
        versionName = System.getenv("ANDROID_VERSION_NAME") ?: "1.0"
    }
    signingConfigs {
        if (ks != null) create("upload") {
            storeFile = file(ks)
            storeType = "pkcs12"
            storePassword = System.getenv("ANDROID_KEY_PASS")
            keyAlias = "upload"
            keyPassword = System.getenv("ANDROID_KEY_PASS")
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (ks != null) signingConfig = signingConfigs.getByName("upload")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.7.4")
}

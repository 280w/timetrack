plugins {
    id("com.android.application")
}

android {
    namespace = "com.local.timetrack.tablet"
    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "com.local.timetrack.tablet"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "0.1.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = false
        }
    }
}

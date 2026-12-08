plugins {
    id("com.android.application")
}

android {
    namespace = "com.local.timetrack"
    compileSdk {
        version = release(37)
    }

    defaultConfig {
        applicationId = "com.local.timetrack"
        minSdk = 26
        targetSdk = 34
        versionCode = 3
        versionName = "0.3.0"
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

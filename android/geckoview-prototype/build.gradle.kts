import org.gradle.api.file.DirectoryProperty
import org.gradle.api.tasks.OutputDirectory

plugins {
    id("com.android.application") version "9.5.3"
}

abstract class GenerateGeckoBuildIdentity : Exec() {
    @get:OutputDirectory
    abstract val assetDirectory: DirectoryProperty
}

val geckoViewVersion = "161.0.20261118180411"
val repositoryRoot = projectDir.parentFile.parentFile
val generatedAssets = layout.buildDirectory.dir("generated/areGeckoAssets")
val sourceSha = providers.gradleProperty("areSourceSha")

val generateGeckoBuildIdentity by tasks.registering(GenerateGeckoBuildIdentity::class) {
    description = "Verify the committed source revision and generate the native build identity asset"
    group = "build"
    workingDir(repositoryRoot)
    assetDirectory.set(generatedAssets)
    inputs.property("geckoviewVersion", geckoViewVersion)
    inputs.property("sourceSha", sourceSha.orElse(""))
    inputs.file(repositoryRoot.resolve("tools/geckoview_build_identity.py"))
    inputs.files(
        repositoryRoot.resolve("native/raster/core.hpp"),
        repositoryRoot.resolve("native/symbolic/core.hpp"),
        file("src/main/cpp/triangle_scene.hpp"),
        file("src/main/cpp/native_renderer.cpp"),
        file("src/main/cpp/CMakeLists.txt"),
    )
    // Source cleanliness must be checked even when a previous asset is cached.
    outputs.upToDateWhen { false }
    doFirst {
        val revision = sourceSha.orNull
            ?: throw GradleException("Build requires -PareSourceSha=<40-character Git HEAD>")
        commandLine(
            "python3", repositoryRoot.resolve("tools/geckoview_build_identity.py").absolutePath,
            "--sha", revision,
            "--output", assetDirectory.get().file("are-gecko-build.json").asFile.absolutePath,
        )
    }
}

android {
    namespace = "de.arelorian.softwaregpu.gecko"
    compileSdk {
        version = release(37) { minorApiLevel = 2 }
    }
    buildToolsVersion = "37.0.0"
    ndkVersion = "28.2.13676358"

    defaultConfig {
        applicationId = "de.arelorian.softwaregpu.gecko"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        externalNativeBuild {
            cmake {
                targets += "are_gecko_renderer"
                abiFilters += listOf("arm64-v8a", "x86_64")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    externalNativeBuild {
        cmake {
            path = file("src/main/cpp/CMakeLists.txt")
            version = "3.22.1"
        }
    }
    splits {
        abi {
            isEnable = true
            reset()
            include("arm64-v8a", "x86_64")
            isUniversalApk = false
        }
    }
}

androidComponents {
    onVariants(selector().all()) { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(
            generateGeckoBuildIdentity,
            GenerateGeckoBuildIdentity::assetDirectory,
        )
    }
}

tasks.named("preBuild") { dependsOn(generateGeckoBuildIdentity) }

dependencies {
    implementation("org.mozilla.geckoview:geckoview:$geckoViewVersion")
}

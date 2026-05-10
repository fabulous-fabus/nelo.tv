package tv.nelo.app.data.security

import java.io.File
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class RootDetection @Inject constructor() {

    fun isRooted(): Boolean {
        return checkSuBinary() || checkRootApps() || checkBuildTags()
    }

    private fun checkSuBinary(): Boolean {
        val paths = arrayOf(
            "/system/bin/su", "/system/xbin/su", "/sbin/su",
            "/system/su", "/system/bin/.ext/.su", "/system/usr/we-need-root/su-backup",
            "/data/local/su", "/data/local/bin/su", "/data/local/xbin/su"
        )
        return paths.any { File(it).exists() }
    }

    private fun checkRootApps(): Boolean {
        val packages = arrayOf(
            "com.topjohnwu.magisk",
            "com.noshufou.android.su",
            "com.thirdparty.superuser",
            "eu.chainfire.supersu",
            "com.koushikdutta.superuser"
        )
        return packages.any {
            try {
                File("/data/data/$it").exists()
            } catch (e: Exception) {
                false
            }
        }
    }

    private fun checkBuildTags(): Boolean {
        val tags = android.os.Build.TAGS ?: return false
        return tags.contains("test-keys")
    }
}

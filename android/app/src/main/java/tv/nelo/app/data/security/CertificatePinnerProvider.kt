package tv.nelo.app.data.security

import okhttp3.CertificatePinner
import javax.inject.Inject
import javax.inject.Singleton

@Singleton
class CertificatePinnerProvider @Inject constructor() {

    fun provide(): CertificatePinner {
        return CertificatePinner.Builder()
            // Replace with actual SHA-256 pins from nelo.tv certificate
            // Run: openssl s_client -connect api.nelo.tv:443 | openssl x509 -pubkey -noout | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64
            .add("api.nelo.tv", "sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=")
            .add("api.nelo.tv", "sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=") // backup pin
            .build()
    }
}

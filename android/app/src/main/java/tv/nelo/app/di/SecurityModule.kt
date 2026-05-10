package tv.nelo.app.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import tv.nelo.app.data.security.CertificatePinnerProvider
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object SecurityModule {

    @Provides
    @Singleton
    fun provideCertificatePinnerProvider(): CertificatePinnerProvider = CertificatePinnerProvider()
}

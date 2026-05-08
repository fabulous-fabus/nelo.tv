# Nelo.tv — 7 Prompts Claude Code complets
# Ordre de création : 1 API → 2 Back-office → 3 Admin → 4 Vitrine → 5 iOS → 6 tvOS → 7 Android TV

---

## PROMPT 1 — API intermédiaire (le cœur)

```
Crée une API REST en Node.js/Express qui fait le pont entre
l'app Nelo.tv et le serveur Xtream Codes de chaque vendeur IPTV.

## Rôle
L'app ne connaît jamais l'URL Xtream Codes du vendeur.
Elle s'authentifie uniquement auprès de cette API.

## Gestion des tokens par durée d'abonnement
- 30 jours  (abonnement 1 mois)
- 90 jours  (abonnement 3 mois)
- 180 jours (abonnement 6 mois)
- 365 jours (abonnement 12 mois)

Le token expire à la même date que l'abonnement.
Renouvellement automatique : si l'abonnement est toujours actif
dans le back-office au moment de l'expiration du token,
un nouveau token de même durée est généré silencieusement.
Aucune intervention du revendeur requise.
La révocation manuelle (suspension, résiliation) prime toujours
sur le renouvellement automatique.

## Notifications d'expiration (retournées dans /user_info)
- Abonnement 30 jours  → alerte si expiration dans moins de 3 jours
- Abonnement 90 jours  → alerte si expiration dans moins de 7 jours
- Abonnement 180 jours → alerte si expiration dans moins de 7 jours
- Abonnement 365 jours → alerte dans moins de 14 jours
                          puis rappel dans moins de 7 jours

## Endpoints

### POST /auth/login
- Reçoit : { username, password, device_id, platform }
- Vérifie credentials + statut abonnement actif
- Récupère la durée d'abonnement depuis la base
- Génère un token JWT avec expiration correspondante
- Retourne : { access_token, refresh_token, expires_at,
               subscription_days, platform }
- Erreurs : credentials invalides, abonnement expiré/suspendu

### POST /auth/refresh
- Vérifie refresh token non révoqué
- Vérifie abonnement toujours actif
- Si actif → nouveau token même durée, rotation refresh token
- Si expiré → erreur 401 avec code "SUBSCRIPTION_EXPIRED"
- Renouvellement automatique silencieux si abonnement actif

### POST /auth/logout
- Ajoute token à la blacklist Redis
- Révoque le refresh token

### GET /channels
- Header : Authorization Bearer token
- Vérifie blacklist avant traitement
- Cache Redis 1h par vendor_id
- Retourne liste parsée JSON

### GET /stream/:channel_id
- Vérifie token + blacklist
- Génère URL signée HMAC valable 4h
- URL Xtream Codes jamais exposée

### GET /user_info
- Retourne : statut, date expiration, connexions actives,
             jours restants, alerte expiration (bool),
             message alerte localisé en français
- MAC address et device key depuis headers app

### GET /health
- Status API sans données sensibles

## Sécurité
- JWT signé HS256, clé secrète rotative (env JWT_SECRET)
- Blacklist tokens révoqués → Redis, vérification à chaque requête
- Rate limiting : 60 requêtes/minute par IP (express-rate-limit)
- Brute force : blocage IP après 5 tentatives (express-brute)
- CORS : whitelist origines autorisées uniquement
- Helmet.js : HSTS, CSP, X-Frame, XSS
- HTTPS obligatoire
- URL Xtream Codes : chiffrée AES-256-GCM en base
- URLs flux : signées HMAC, valables 4h
- Logs complets (IP, user, action, timestamp)
- Données sensibles jamais loggées
- PostgreSQL non exposé (localhost only)
- Row Level Security activé
- Requêtes paramétrées uniquement

## Stack
- Node.js + Express
- PostgreSQL + Prisma
- Redis (blacklist + cache)
- JWT + bcrypt
- Helmet.js + express-rate-limit + express-brute
- Docker ready

## Structure
- /src/routes
- /src/middleware (auth, rateLimit, security)
- /src/services (crypto, jwt, cache, subscription)
- /src/models
- docker-compose.yml
- .env.example
```

---

## PROMPT 2 — Back-office vendeur

```
Crée une application web complète en Node.js/Express +
PostgreSQL + React pour le back-office d'un vendeur IPTV Nelo.tv.

## Gestion des abonnements clients

### Durées disponibles
- 1 mois (30 jours)
- 3 mois (90 jours)
- 6 mois (180 jours)
- 12 mois (365 jours)

### Création d'un abonnement
- Nom client, email, téléphone
- Durée : 1 / 3 / 6 / 12 mois
- Prix encaissé (libre)
- Génération automatique identifiant + mot de passe
- L'API génère automatiquement le token avec la bonne durée
- Envoi automatique SMS + email au client :
  identifiants + lien App Store + lien APK Android TV

### Renouvellement automatique
- Si le revendeur renouvelle AVANT expiration :
  l'API prolonge le token silencieusement sans action du client
- Le client ne ressaisit jamais ses identifiants
  si renouvellement effectué avant expiration
- Aucune intervention du revendeur pour envoyer
  de nouveaux identifiants

### Statuts
- Actif
- Expire bientôt (seuils : 3j / 7j / 14j selon durée)
- Expiré
- Suspendu
- Impayé

### Actions
- Renouveler, suspendre, révoquer, modifier
- Révocation → webhook immédiat vers API → blacklist Redis
- Confirmation visuelle : "Accès coupé dans les 5 secondes"

## Alertes automatiques (cron jobs)
- Abonnement 30 jours  → SMS/email à J-3
- Abonnement 90 jours  → SMS/email à J-7
- Abonnement 180 jours → SMS/email à J-7
- Abonnement 365 jours → SMS/email à J-14 puis J-7
- J0 : suspension automatique de l'accès
- J+7 : archivage

## Tableau de bord
- Compteurs : actifs / expire bientôt / expirés / impayés / total
- Revenus du mois
- Graphique activations sur 12 mois
- Alertes prioritaires en haut de page

## Gestion des clients
- Fiche client : nom, contact, historique abonnements
- Notes internes
- Multi-abonnements par client

## Facturation
- Suivi paiements reçus / en attente
- Export CSV comptable
- Marquage manuel payé / impayé

## Paramètres vendeur
- Lien Xtream Codes (stocké chiffré AES-256)
- Bouton "Révéler" avec confirmation mot de passe
- Nom de marque + logo
- Templates SMS/email personnalisables
- Clé API SMS (Twilio)

## Sécurité
- Mots de passe hashés bcrypt (salt 12)
- JWT httpOnly + Secure + SameSite=Strict cookie
- CSRF token sur chaque requête mutante
- 2FA TOTP optionnel (Google Authenticator / Authy)
- Blocage IP après 5 tentatives (15 minutes)
- Session expiration : 8h inactivité
- Row Level Security PostgreSQL (isolation par vendeur)
- Logs d'accès aux données sensibles
- Validation/sanitisation toutes les entrées (Zod)
- Helmet.js sur toutes les routes

## Stack
- Backend : Node.js + Express + PostgreSQL
- Frontend : React + Tailwind CSS
- Auth : JWT httpOnly + bcrypt + CSRF
- 2FA : speakeasy + qrcode
- Validation : Zod
- Cron : node-cron
- Email : Nodemailer
- SMS : Twilio
- ORM : Prisma avec RLS

## Design
- Dark mode (#0f0f0f, accent #00B4D8, orange #FF6B35)
- Logo Nelo.tv en header
- Sidebar navigation
- Tables avec pagination et filtres
- Badge durée abonnement coloré (30j / 90j / 180j / 365j)
- Indicateur session active (timer expiration)
- Responsive

## Structure
- /backend
- /frontend
- docker-compose.yml
- .env.example
```

---

## PROMPT 3 — Dashboard admin (toi)

```
Crée une application web en Node.js/Express + PostgreSQL + React
pour le dashboard administrateur de la plateforme Nelo.tv.

## Rôle
Interface privée pour le propriétaire de la plateforme.
Supervision de tous les vendeurs et revenus.

## Tableau de bord global
- Nombre de vendeurs actifs / en trial / churned
- MRR (Monthly Recurring Revenue)
- Revenus abonnements SaaS du mois
- Graphiques sur 12 mois
- Répartition abonnements par durée (30 / 90 / 180 / 365 jours)

## Gestion des vendeurs
- Liste complète avec statut abonnement SaaS
- Fiche vendeur :
  - Infos compte
  - Nombre clients actifs par durée d'abonnement
  - Historique paiements
  - Lien Xtream Codes (masqué)
- Actions : suspendre, résilier, changer d'offre

## Facturation
- Suivi abonnements SaaS via Stripe webhooks
- Export comptable global CSV

## Logs & monitoring
- Dernières activations de credentials (tous vendeurs)
- Tokens générés par durée (30 / 90 / 180 / 365j)
- Renouvellements automatiques du jour
- Révocations manuelles du jour
- Erreurs API
- Alertes vendeur sans paiement

## Gestion des offres
- Modifier les prix des plans
- Créer des codes promo

## Sécurité
- Accès restreint à ton IP fixe uniquement
- Double authentification obligatoire (email + TOTP)
- Mot de passe hashé bcrypt salt 14
- Session expiration : 2h non renouvelable
- Alerte email à chaque connexion réussie
- Audit trail complet de toutes les actions admin
- Stripe webhooks : vérification signature obligatoire
- Aucune donnée Xtream Codes visible dans l'admin

## Stack
- Backend : Node.js + Express + PostgreSQL
- Frontend : React + Tailwind CSS
- Auth : JWT + bcrypt salt 14 + TOTP obligatoire
- IP whitelist middleware custom
- Stripe webhooks avec vérification signature
- Prisma ORM

## Design
- Dark mode (#0f0f0f, accent #00B4D8, orange #FF6B35)
- Sidebar navigation
- KPI cards en haut
- Tables avec filtres et export
- Audit log visible en bas de page
```

---

## PROMPT 4 — Site vitrine + Stripe

```
Crée un site vitrine one-page en HTML/CSS/JS vanilla en français
pour la plateforme SaaS Nelo.tv destinée aux vendeurs IPTV.

## Positionnement
"Offrez à vos clients une expérience IPTV clé en main en 30 secondes"
Cible : revendeurs IPTV qui veulent se différencier par la simplicité.

## Sections

### Hero
- Logo Nelo.tv
- Titre : "Vendez l'IPTV le plus simple du marché"
- Sous-titre : "Vos clients reçoivent un identifiant et un mot de passe.
  C'est tout. L'app fait le reste."
- Bouton CTA : "Démarrer 30 jours gratuits"

### Problème / Solution
- Avant : fichiers M3U, tutoriels YouTube, clients perdus,
  support débordé
- Après : 2 champs, 30 secondes, zéro ticket support

### Fonctionnalités
- App iOS, Apple TV et Android TV à votre marque
- Back-office de gestion des abonnements
- Génération automatique des identifiants
- Envoi SMS/email automatique au client
- Renouvellement automatique sans intervention
- Tokens 30 / 90 / 180 / 365 jours selon durée abonnement
- Suivi actifs / expirés / impayés
- Relances automatiques

### Mode LIBRE inclus
- L'app propose aussi un mode M3U libre pour la communauté
- Base d'utilisateurs existante = preuve sociale pour vos clients

### Tarifs
3 offres :
- Starter    49€/mois  (app commune)
- Business   99€/mois + 199€ setup (white-label)
- Premium   199€/mois + 499€ setup
  (white-label + API dédiée + support prioritaire)
Bouton Stripe sur chaque offre.

### Mention légale visible
"Nelo.tv est un lecteur de flux multimédia.
Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu."

### Footer
CGU / Mentions légales / Contact

## Intégration Stripe
- Stripe Checkout pour chaque offre (abonnement mensuel)
- Après paiement : redirection vers le back-office avec compte créé

## Sécurité
- HTTPS uniquement
- Headers Nginx : HSTS, CSP, X-Frame-Options, X-XSS-Protection
- Formulaire contact : honeypot anti-spam + rate limit
- Pas de cookies tiers, conformité RGPD
- Bandeau consentement cookies

## Design
- Dark mode (#0f0f0f, accent #00B4D8, orange #FF6B35)
- Logo Nelo.tv en header
- Mobile-first, responsive
- HTML/CSS/JS vanilla, tout inline, aucune dépendance externe

## Variables configurables en haut du fichier
- NOM_PLATEFORME = "Nelo.tv"
- EMAIL_CONTACT
- STRIPE_PUBLIC_KEY
- URLS des plans Stripe
```

---

## PROMPT 5 — App iPhone/iPad (iOS)

```
Crée un projet Xcode complet en SwiftUI pour l'application
iPhone et iPad Nelo.tv.

## Double mode d'entrée (écran d'accueil)
Proposer deux options dès le premier lancement :

### Mode SIMPLE (via revendeur)
- Deux champs : Identifiant / Mot de passe
- Appel API Nelo.tv (jamais Xtream Codes directement)
- Token généré selon durée abonnement :
  30 / 90 / 180 / 365 jours
- Renouvellement automatique silencieux si abonnement actif
- Le client ne ressaisit jamais ses identifiants
  tant que le revendeur renouvelle avant expiration
- Credentials stockés dans le Keychain iOS
- L'URL M3U n'est jamais visible par l'utilisateur

### Mode LIBRE (lien M3U)
- Champ URL M3U ou coller le contenu M3U
- Champ nom optionnel
- Pas de compte requis
- Sauvegarde locale (UserDefaults)
- Bouton "Rafraîchir la liste"

## Notifications d'expiration (Mode SIMPLE uniquement)
- Abonnement 30 jours  → notification push à J-3
- Abonnement 90 jours  → notification push à J-7
- Abonnement 180 jours → notification push à J-7
- Abonnement 365 jours → notification push à J-14 puis J-7
- Message : "Votre abonnement Nelo.tv expire dans X jours.
  Contactez votre revendeur pour renouveler."

## Section "Mon abonnement" (Mode SIMPLE, dans Paramètres)
- Statut : badge coloré (Actif / Expire bientôt / Expiré)
- Date d'expiration formatée en français
- Durée abonnement : 1 mois / 3 mois / 6 mois / 12 mois
- Jours restants
- Connexions : X / X utilisées
- Alerte visuelle si expiration proche

Mon appareil :
- MAC Address (NetworkInterface iOS)
- Device Key (UIDevice.current.identifierForVendor)
- Bouton "Copier" sur chaque valeur

Bouton : "Contacter mon revendeur"
→ Email ou WhatsApp selon config du revendeur
→ Message pré-rempli :
  "Bonjour, mon identifiant est [username],
   mon abonnement expire le [date].
   Je souhaite renouveler."

## Mention légale (Paramètres + CGU)
"Nelo.tv est un lecteur de flux multimédia.
Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu.
Les flux sont fournis exclusivement par votre prestataire de service."

## Fonctionnalités
- Multi-profils (nom, avatar emoji, favoris, historique)
- PIN parental hashé SHA-256+salt (blocage 18+,
  verrouillage inactivité, 5 tentatives max puis blocage 10 min)
- Liste chaînes : logo, nom, recherche, catégories, favoris
- Lecteur AVPlayer : play/pause, plein écran, volume, luminosité
- Avance rapide : +10s, +30s, -10s, -30s (boutons + swipe)
- Pistes audio multiples avec mémorisation par profil
- Sous-titres (CEA-608, WebVTT, TTML) + personnalisation
- Traduction sous-titres Apple Translation (iOS 17.4+)
- Retry automatique si flux indisponible

## Sécurité
- Keychain iOS pour credentials et tokens JWT
- Certificate pinning sur api.nelo.tv (URLSession)
- HTTPS / TLS 1.2 minimum
- Blacklist vérifiée à chaque lancement
- Déconnexion automatique si token révoqué (401)
- Refresh automatique avant expiration
- Masquage contenu en background (screenshot protection)
- Détection jailbreak : avertissement
- Face ID / Touch ID optionnel pour déverrouiller l'app
- Effacement complet à la déconnexion
- Aucune donnée sensible loggée

## Architecture
- SwiftUI + MVVM
- AVKit / AVFoundation
- Keychain pour tous les secrets
- URLSession avec certificate pinning
- Apple Translation (feature flag iOS 17.4+)
- Notifications push (UNUserNotificationCenter)
- Aucune dépendance SPM externe
- iOS 16+

## Design
- Dark mode uniquement, accent #00B4D8, orange #FF6B35
- Logo Nelo.tv sur l'écran d'accueil
- Grands boutons, interface épurée
- Screenshot protection en background
- Badge statut : vert (Actif) / orange (Expire bientôt) / rouge (Expiré)
- Animations fluides

## Structure fichiers
- Models/ : Channel, Profile, ParentalControl, UserInfo
- Services/ : AuthService, KeychainService, APIService,
              DeviceService, SecurityService, NotificationService
- ViewModels/ : Auth, Profile, ChannelList, Player, UserInfo
- Views/ : Welcome, ModeSelector, LoginSimple, LoginLibre,
           ProfileSelector, ChannelList, Player,
           ParentalPIN, Settings, SubscriptionView
- ContentView.swift
```

---

## PROMPT 6 — App Apple TV (tvOS)

```
Crée un projet Xcode complet en SwiftUI pour l'application
Apple TV Nelo.tv (tvOS).

## Spécificités tvOS
- Navigation entièrement à la télécommande Siri Remote
- Focus engine SwiftUI
- Interface optimisée grand écran 4K
- Credentials stockés chiffrés via CryptoKit
- Même API_BASE_URL que l'app iPhone

## Double mode d'entrée
### Mode SIMPLE
- Deux champs navigables à la télécommande
- Clavier tvOS natif
- Token selon durée abonnement : 30 / 90 / 180 / 365 jours
- Renouvellement automatique silencieux
- Credentials mémorisés, jamais à ressaisir si renouvellement actif

### Mode LIBRE
- Champ URL M3U navigable à la télécommande
- Sauvegarde locale chiffrée

## Notifications d'expiration (Mode SIMPLE)
- Alerte visuelle dans l'app selon durée abonnement :
  (pas de push natif tvOS → bannière dans l'interface)
- Abonnement 30j → alerte J-3
- Abonnement 90j / 180j → alerte J-7
- Abonnement 365j → alerte J-14 puis J-7

## Section "Mon abonnement" (dans Paramètres)
- Statut badge coloré
- Date expiration en français
- Durée abonnement + jours restants
- Device Key affiché en gros (lisible à distance)
- MAC Address si disponible
- Affichage en grands caractères (pas de copier-coller TV)

## Fonctionnalités
- Liste chaînes : grille grandes tuiles, catégories,
  recherche vocale Siri Remote, favoris
- Lecteur AVPlayer plein écran natif
- Contrôles télécommande : play/pause,
  avance/retour 10s et 30s
- Sélection piste audio multiple
- Sous-titres (CEA-608, WebVTT, TTML)
- Multi-profils (tuiles avatar emoji)
- PIN parental navigable D-pad,
  5 tentatives max puis blocage 10 min

## Mention légale (Paramètres)
"Nelo.tv est un lecteur de flux multimédia.
Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu."

## Sécurité
- CryptoKit pour chiffrement local (AES-256)
- Certificate pinning URLSession
- HTTPS / TLS 1.2 minimum
- Déconnexion automatique sur 401
- Refresh token automatique
- PIN hashé SHA-256 + salt
- Masquage contenu si veille active

## Architecture
- SwiftUI + MVVM
- AVKit / AVFoundation + TVUIKit
- CryptoKit pour stockage chiffré
- URLSession avec certificate pinning
- tvOS 16+
- Aucune dépendance SPM externe

## Design
- Dark mode (#0f0f0f, accent #00B4D8, orange #FF6B35)
- Logo Nelo.tv sur l'écran d'accueil
- Tuiles larges avec effet focus (scale + ombre)
- Typographie grande lisible à distance
- Badge statut : vert / orange / rouge
- Animations fluides focus/sélection

## Structure fichiers
- Models/ : Channel, Profile, ParentalControl, UserInfo
- Services/ : AuthService, APIService, StorageService,
              DeviceService, SecurityService
- ViewModels/ : Auth, Profile, ChannelList, Player, UserInfo
- Views/ : Welcome, ModeSelector, LoginSimple, LoginLibre,
           ProfileSelector, ChannelGrid, Player,
           ParentalPIN, Settings, SubscriptionView
- ContentView.swift
```

---

## PROMPT 7 — App Android TV + Fire TV Stick

```
Crée un projet Android Studio complet en Kotlin + Jetpack Compose
pour l'application Android TV et Fire TV Stick Nelo.tv.

## Cible
- Android TV / Google TV (Sony, Philips, Nvidia Shield...)
- Fire TV Stick (Amazon)
- Distribution : APK signé sur dl.nelo.tv + Google Play Store TV

## Double mode d'entrée
### Mode SIMPLE
- Deux champs navigables au D-pad
- Clavier Android TV natif
- Token selon durée abonnement : 30 / 90 / 180 / 365 jours
- Renouvellement automatique silencieux si abonnement actif
- Credentials stockés EncryptedSharedPreferences
- Jamais à ressaisir si renouvellement effectué avant expiration

### Mode LIBRE
- Champ URL M3U navigable au D-pad
- Sauvegarde chiffrée locale

## Notifications d'expiration (Mode SIMPLE)
- Bannière dans l'app selon durée :
- Abonnement 30j → alerte J-3
- Abonnement 90j / 180j → alerte J-7
- Abonnement 365j → alerte J-14 puis J-7
- Message : "Votre abonnement expire dans X jours.
  Contactez votre revendeur."

## Section "Mon abonnement" (dans Paramètres)
- Statut badge coloré
- Date expiration formatée en français
- Durée abonnement + jours restants
- MAC Address (NetworkInterface Android)
- Device Key (Settings.Secure.ANDROID_ID)
- Affichage en grands caractères lisibles à distance
- Bouton D-pad "Copier" si disponible

## Fonctionnalités
- Liste chaînes : grille Leanback BrowseSupportFragment,
  catégories en lignes, recherche, favoris
- Lecteur ExoPlayer (Media3) plein écran natif
- Contrôles D-pad : play/pause, avance/retour 10s et 30s
- Pistes audio multiples
- Sous-titres (CEA-608, WebVTT, TTML)
- Multi-profils avec PIN parental D-pad
  (5 tentatives max, blocage 10 min)
- Retry automatique si flux indisponible

## Mention légale (Paramètres + À propos)
"Nelo.tv est un lecteur de flux multimédia.
Nous ne fournissons, n'hébergeons ni ne distribuons aucun contenu.
Les flux sont fournis exclusivement par votre prestataire de service."

## Sécurité
- EncryptedSharedPreferences (AES-256) pour credentials et tokens
- Certificate pinning OkHttp CertificatePinner
- HTTPS / TLS 1.2 minimum obligatoire
- Interceptor OkHttp : vérification token à chaque requête
- Déconnexion automatique sur 401
- Refresh token automatique
- PIN parental hashé bcrypt, stocké chiffré
- FLAG_SECURE activé (protection screenshot)
- Détection root : avertissement si détecté
- ProGuard/R8 activé pour obfuscation du code

## Architecture
- Kotlin + Jetpack Compose TV
- ExoPlayer Media3
- Retrofit + OkHttp avec CertificatePinner
- EncryptedSharedPreferences
- Hilt injection de dépendances
- MVVM + StateFlow
- Leanback Support Library
- minSdk 21 (Android 5.0+)

## Dépendances (build.gradle)
- androidx.media3:media3-exoplayer
- androidx.media3:media3-ui
- androidx.leanback:leanback
- androidx.tv:tv-foundation
- androidx.tv:tv-material
- com.squareup.retrofit2:retrofit
- com.google.dagger:hilt-android
- androidx.security:security-crypto
- androidx.biometric:biometric

## Design
- Dark mode (#0f0f0f, accent #00B4D8, orange #FF6B35)
- Logo Nelo.tv sur l'écran d'accueil
- Tuiles larges avec effet focus
- Typographie grande lisible à distance
- Badge statut : vert / orange / rouge
- FLAG_SECURE activé

## Structure
- data/
  - api/ : ApiService, AuthRepository
  - model/ : Channel, Profile, UserInfo
  - storage/ : CredentialsStorage, TokenStorage
  - security/ : CertificatePinner, RootDetection
- ui/
  - welcome/ : WelcomeFragment
  - mode/ : ModeSelectorFragment
  - login/ : LoginSimpleFragment, LoginLibreFragment
  - profiles/ : ProfileSelectorFragment
  - channels/ : ChannelBrowseFragment
  - player/ : PlayerActivity, PlayerViewModel
  - settings/ : SettingsFragment, SubscriptionFragment
- di/ : AppModule, NetworkModule, SecurityModule
- MainActivity.kt

## Contraintes
- APK signé prêt pour distribution directe sur dl.nelo.tv
- Compatible Fire TV (fonctions de base sans services Google)
- Entitlements réseau dans AndroidManifest.xml
- MIME type APK correctement configuré sur le serveur Nginx
```

---

## PROMPT BONUS — Configuration Nginx sécurisée (VPS)

```
Crée une configuration Nginx complète et sécurisée pour héberger
la plateforme Nelo.tv sur un VPS Ubuntu 24.

## Domaines à configurer
- nelo.tv          → Site vitrine (HTML statique)
- app.nelo.tv      → Back-office vendeur (Node.js port 3001)
- admin.nelo.tv    → Dashboard admin (Node.js port 3002)
- api.nelo.tv      → API intermédiaire (Node.js port 3000)
- dl.nelo.tv       → Distribution APK Android TV

## SSL
- Let's Encrypt via Certbot pour tous les domaines
- Renouvellement automatique (cron certbot renew)
- Redirection HTTP → HTTPS obligatoire
- HSTS : max-age=31536000; includeSubDomains; preload

## Headers sécurité (globaux)
- X-Frame-Options: SAMEORIGIN
- X-XSS-Protection: 1; mode=block
- X-Content-Type-Options: nosniff
- Referrer-Policy: strict-origin-when-cross-origin
- Content-Security-Policy: default-src 'self'
- Permissions-Policy: geolocation=(), microphone=(), camera=()
- Strict-Transport-Security: max-age=31536000; includeSubDomains; preload

## Rate limiting
- api.nelo.tv   : 60 requêtes/minute par IP
- app.nelo.tv   : 30 requêtes/minute par IP
- admin.nelo.tv : 10 requêtes/minute par IP
- dl.nelo.tv    : 5 téléchargements/minute par IP

## Spécificités par domaine

### admin.nelo.tv
- Restriction IP : allow [TON_IP_FIXE]; deny all;
- Authentification HTTP basique EN PLUS du login app
- Log séparé : /var/log/nginx/admin-access.log

### dl.nelo.tv
- MIME type : application/vnd.android.package-archive apk
- Content-Disposition: attachment (force le téléchargement)
- Cache APK : 1 heure
- Log téléchargements : /var/log/nginx/apk-downloads.log

## Protection DDoS basique
- limit_conn : max 20 connexions simultanées par IP
- client_body_timeout : 10s
- client_header_timeout : 10s
- keepalive_timeout : 15s
- client_max_body_size : 10m (100m pour upload APK)

## Blocage
- User-Agents vides ou suspects
- Scans communs (/.env, /.git, /wp-admin, /phpmyadmin)
- Méthodes HTTP non utilisées (TRACE)
- Retourner 444 sur requêtes suspectes

## Gzip
- Activé pour text/plain, text/css, application/json,
  application/javascript, text/xml

## Logs
- Format enrichi : IP, date, méthode, URL, status,
  taille, referrer, user-agent, temps de réponse
- Rotation quotidienne, 30 jours de rétention

## UFW
- ufw default deny incoming
- ufw default allow outgoing
- ufw allow 22/tcp
- ufw allow 80/tcp
- ufw allow 443/tcp
- ufw enable

## Fichiers à produire
- /etc/nginx/nginx.conf
- /etc/nginx/sites-available/nelo-vitrine
- /etc/nginx/sites-available/nelo-app
- /etc/nginx/sites-available/nelo-admin
- /etc/nginx/sites-available/nelo-api
- /etc/nginx/sites-available/nelo-dl
- /etc/nginx/snippets/security-headers.conf
- /etc/nginx/snippets/ssl-params.conf
- setup.sh (installation complète automatique)
- certbot-setup.sh (SSL tous les domaines)
```

---

## Récapitulatif — Ordre de lancement dans Claude Code

| Ordre | Composant            | Pourquoi                          |
|-------|----------------------|-----------------------------------|
| 1     | API intermédiaire    | Base de tout                      |
| 2     | Back-office vendeur  | Dépend de l'API                   |
| 3     | Dashboard admin      | Dépend du back-office             |
| 4     | Site vitrine         | Dépend de Stripe configuré        |
| 5     | App iPhone/iPad      | Dépend de l'API                   |
| 6     | App Apple TV         | Dépend de l'API                   |
| 7     | App Android TV       | Dépend de l'API                   |
| Bonus | Config Nginx VPS     | Déployer après les 4 premiers     |

# Guide de déploiement Nelo.tv — Étape par étape

> **Légende**
> - 💻 **TON MAC** — commandes à taper dans le Terminal de ton ordinateur
> - 🖥️ **VPS** — commandes à taper après connexion SSH sur le serveur
> - 🌐 **NAVIGATEUR** — actions dans un site web
> - ⚠️ **ATTENTION** — point critique à ne pas rater
> - ✅ **VÉRIFIE** — comment savoir que ça a marché

---

## AVANT DE COMMENCER — Ce dont tu as besoin

| Élément | Où l'obtenir | Coût estimé |
|---------|-------------|-------------|
| VPS Ubuntu 24.04 | Hostinger, OVH, DigitalOcean | ~5–10€/mois |
| Nom de domaine nelo.tv | Déjà acquis | — |
| Compte Apple Developer | developer.apple.com | 99€/an |
| Compte Google Play Console | play.google.com/console | 25€ une fois |
| Xcode installé sur Mac | Mac App Store | Gratuit |
| Android Studio installé | developer.android.com | Gratuit |
| Git installé sur Mac | Inclus avec Xcode tools | Gratuit |

---

## PARTIE 1 — TON MAC : Préparer le projet

### Étape 1 — Ouvrir le Terminal

💻 **TON MAC**

Sur ton Mac :
1. Appuie sur `Cmd + Espace`
2. Tape `Terminal`
3. Appuie sur `Entrée`

Une fenêtre noire ou blanche s'ouvre. C'est le Terminal. Tu vas l'utiliser souvent.

---

### Étape 2 — Vérifier que tu as les outils de base

💻 **TON MAC** — Copie-colle chaque ligne une par une et appuie sur Entrée :

```bash
# Vérifie que Node.js est installé
node -v
```

Si tu vois `v20.x.x` → ✅ Node.js est installé.
Si tu vois "command not found" → va sur https://nodejs.org et télécharge la version LTS.

```bash
# Vérifie que Git est installé
git --version
```

Si tu vois `git version 2.x.x` → ✅ Git est installé.
Si non → dans le Terminal tape `xcode-select --install` et suis les instructions.

---

### Étape 3 — Aller dans le dossier du projet

💻 **TON MAC**

```bash
cd ~/Desktop/claude/nelo.tv
```

`cd` veut dire "change directory" = naviguer dans un dossier.

✅ **VÉRIFIE** — tape cette commande pour voir où tu es :
```bash
pwd
```
Tu dois voir : `/Users/tonnom/Desktop/claude/nelo.tv`

---

## PARTIE 2 — NAVIGATEUR : Configurer le DNS

> **C'est quoi le DNS ?** C'est le carnet d'adresses d'Internet. Tu dis à Hostinger :
> "Quand quelqu'un tape nelo.tv, envoie-le vers mon serveur à l'adresse IP X.X.X.X"

### Étape 4 — Trouver l'IP de ton VPS

🌐 **NAVIGATEUR**

1. Connecte-toi sur le panel Hostinger (ou OVH, DigitalOcean)
2. Va dans la section **VPS** ou **Serveurs**
3. Note l'**adresse IPv4** de ton serveur. Elle ressemble à : `185.241.xxx.xxx`

⚠️ **ATTENTION** — Note cette IP quelque part. Tu en as besoin dans toutes les étapes suivantes.

---

### Étape 5 — Configurer les enregistrements DNS

🌐 **NAVIGATEUR** — Dans Hostinger > Domaines > nelo.tv > DNS

Crée ces 6 enregistrements de type **A** :

| Nom (Host) | Type | Valeur (Points to) | TTL |
|------------|------|-------------------|-----|
| `@` | A | IP_DE_TON_VPS | 3600 |
| `www` | A | IP_DE_TON_VPS | 3600 |
| `api` | A | IP_DE_TON_VPS | 3600 |
| `app` | A | IP_DE_TON_VPS | 3600 |
| `admin` | A | IP_DE_TON_VPS | 3600 |
| `dl` | A | IP_DE_TON_VPS | 3600 |

> Le `@` représente le domaine principal (nelo.tv sans sous-domaine).

✅ **VÉRIFIE** — Attends 5–30 minutes, puis depuis ton Mac :
```bash
dig nelo.tv A +short
```
Tu dois voir l'IP de ton VPS s'afficher. Si tu vois encore une vieille IP, attends encore.

---

## PARTIE 3 — TON MAC : Se connecter au VPS

### Étape 6 — Connexion SSH

> **C'est quoi SSH ?** C'est une connexion sécurisée à distance. Comme si tu étais physiquement devant le serveur.

💻 **TON MAC** — Remplace `IP_DE_TON_VPS` par ta vraie IP :

```bash
ssh root@IP_DE_TON_VPS
```

La première fois, il demande :
```
Are you sure you want to continue connecting (yes/no)?
```
Tape `yes` puis Entrée.

Il demande le mot de passe → tape le mot de passe root de ton VPS (celui donné par Hostinger dans l'email).

✅ **VÉRIFIE** — Tu dois voir quelque chose comme :
```
root@ubuntu-server:~#
```
Tu es maintenant **sur le serveur**. Tout ce que tu tapes maintenant s'exécute sur le VPS.

---

## PARTIE 4 — VPS : Installation de base

### Étape 7 — Mettre à jour le système

🖥️ **VPS** — Copie-colle tout ce bloc d'un coup :

```bash
apt-get update && apt-get upgrade -y
```

> Ça met à jour tous les logiciels du serveur. Peut prendre 2–5 minutes.

---

### Étape 8 — Installer les outils essentiels

🖥️ **VPS**

```bash
apt-get install -y curl wget git vim ufw fail2ban certbot python3-certbot-nginx apache2-utils
```

> - `curl/wget` = télécharger des fichiers
> - `git` = gérer le code source
> - `ufw` = pare-feu (firewall)
> - `fail2ban` = bloque les tentatives de hack
> - `certbot` = crée les certificats SSL (cadenas HTTPS)
> - `apache2-utils` = pour créer des mots de passe sécurisés

---

### Étape 9 — Installer Node.js 20

🖥️ **VPS**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
node -v
```

✅ **VÉRIFIE** — Tu dois voir `v20.x.x`

---

### Étape 10 — Installer PM2

> **C'est quoi PM2 ?** C'est un gestionnaire de processus. Il s'assure que tes applications Node.js restent actives même si elles plantent ou si le serveur redémarre.

🖥️ **VPS**

```bash
npm install -g pm2
pm2 startup systemd -u root --hp /root
```

La deuxième commande affiche une ligne à copier-coller. Copie-la et exécute-la.
Elle ressemble à : `sudo env PATH=... pm2 startup systemd -u root --hp /root`

---

### Étape 11 — Installer Nginx

🖥️ **VPS**

```bash
apt-get install -y nginx libnginx-mod-http-headers-more-filter
systemctl enable nginx
systemctl start nginx
```

✅ **VÉRIFIE** — Ouvre `http://IP_DE_TON_VPS` dans ton navigateur.
Tu dois voir la page par défaut de Nginx "Welcome to nginx!"

---

### Étape 12 — Installer PostgreSQL (base de données)

🖥️ **VPS**

```bash
apt-get install -y postgresql postgresql-contrib
systemctl enable postgresql
systemctl start postgresql
```

Crée l'utilisateur et la base de données :

```bash
sudo -u postgres psql
```

Tu es maintenant dans l'interface PostgreSQL (tu vois `postgres=#`).
Copie-colle ces lignes **une par une** — remplace `MOT_DE_PASSE_FORT` par un vrai mot de passe :

```sql
CREATE USER nelo_user WITH PASSWORD 'MOT_DE_PASSE_FORT';
CREATE DATABASE nelo_db OWNER nelo_user;
\q
```

> Le `\q` quitte PostgreSQL. Note bien le mot de passe, tu en as besoin après.

---

### Étape 13 — Installer Redis (cache)

🖥️ **VPS**

```bash
apt-get install -y redis-server
systemctl enable redis-server
systemctl start redis-server
```

✅ **VÉRIFIE** :
```bash
redis-cli ping
```
Tu dois voir : `PONG`

---

## PARTIE 5 — VPS : Déployer le code

### Étape 14 — Copier le projet sur le serveur

Tu as deux options :

**Option A — Via GitHub (recommandé)**

💻 **TON MAC** — Crée un dépôt privé sur github.com, puis :
```bash
cd ~/Desktop/claude/nelo.tv
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/TON_COMPTE/nelo.tv.git
git push -u origin main
```

🖥️ **VPS** :
```bash
cd /opt
git clone https://github.com/TON_COMPTE/nelo.tv.git
cd nelo.tv
```

**Option B — Via SCP (copie directe)**

💻 **TON MAC** — Remplace IP_DE_TON_VPS :
```bash
scp -r ~/Desktop/claude/nelo.tv root@IP_DE_TON_VPS:/opt/
```

---

### Étape 15 — Configurer l'API Bridge (port 3000)

🖥️ **VPS**

```bash
cd /opt/nelo.tv
```

Crée le fichier de configuration :
```bash
cp .env.example .env
nano .env
```

> `nano` est un éditeur de texte dans le terminal.
> Tu navigues avec les flèches. Tu sauvegardes avec `Ctrl+O` puis Entrée. Tu quittes avec `Ctrl+X`.

Modifie ces lignes dans `.env` :
```
DATABASE_URL=postgresql://nelo_user:MOT_DE_PASSE_FORT@localhost:5432/nelo_db
REDIS_URL=redis://localhost:6379
JWT_SECRET=GENERE_UN_SECRET_LONG_ICI
ENCRYPTION_KEY=GENERE_UNE_CLE_DE_32_CHARS
PORT=3000
NODE_ENV=production
```

> Pour générer un secret aléatoire :
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```
> Copie le résultat dans JWT_SECRET.

Installe les dépendances et lance les migrations :
```bash
npm install
npx prisma migrate deploy
```

Lance avec PM2 :
```bash
pm2 start src/index.js --name nelo-api
pm2 save
```

✅ **VÉRIFIE** :
```bash
pm2 status
```
Tu dois voir `nelo-api` avec le statut `online` en vert.

---

### Étape 16 — Configurer le Backoffice (port 3001)

🖥️ **VPS**

```bash
cd /opt/nelo.tv/backoffice/backend
cp .env.example .env
nano .env
```

Modifie :
```
BACKOFFICE_DATABASE_URL=postgresql://nelo_user:MOT_DE_PASSE_FORT@localhost:5432/nelo_db?schema=backoffice
BRIDGE_DATABASE_URL=postgresql://nelo_user:MOT_DE_PASSE_FORT@localhost:5432/nelo_db
REDIS_URL=redis://localhost:6379
BACKOFFICE_JWT_SECRET=AUTRE_SECRET_LONG
BACKOFFICE_ENCRYPTION_KEY=AUTRE_CLE_32_CHARS
BRIDGE_JWT_SECRET=LE_MEME_QUE_DANS_NELO_API
PORT=3001
NODE_ENV=production
```

```bash
npm install
npx prisma migrate deploy
pm2 start src/index.js --name nelo-backoffice
pm2 save
```

---

### Étape 17 — Builder et déployer le frontend Backoffice

💻 **TON MAC**

```bash
cd ~/Desktop/claude/nelo.tv/backoffice/frontend
npm install
npm run build
```

> `npm run build` crée un dossier `dist/` avec les fichiers HTML/CSS/JS optimisés.

Copie vers le serveur :
```bash
scp -r dist/* root@IP_DE_TON_VPS:/var/www/nelo-app/
```

---

### Étape 18 — Déployer la landing page

💻 **TON MAC**

```bash
scp ~/Desktop/claude/nelo.tv/landing/index.html root@IP_DE_TON_VPS:/var/www/nelo.tv/
```

Si tu as des images ou des fichiers supplémentaires :
```bash
scp -r ~/Desktop/claude/nelo.tv/landing/* root@IP_DE_TON_VPS:/var/www/nelo.tv/
```

---

## PARTIE 6 — VPS : Configurer Nginx

### Étape 19 — Déployer les configs Nginx

🖥️ **VPS**

```bash
cd /opt/nelo.tv/infra/nginx
```

⚠️ **ATTENTION** — Avant de continuer, modifie ton IP dans la config admin :
```bash
nano sites-available/nelo-admin
```
Trouve la ligne `allow 203.0.113.1;` et remplace `203.0.113.1` par ton IP fixe (l'IP de ta connexion internet à la maison ou au bureau).

> Pour trouver ton IP : va sur https://whatismyip.com

Déploie les configs :
```bash
cp nginx.conf /etc/nginx/nginx.conf

for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    cp sites-available/$conf /etc/nginx/sites-available/$conf
done

mkdir -p /etc/nginx/snippets
cp snippets/security-headers.conf /etc/nginx/snippets/
cp snippets/ssl-params.conf /etc/nginx/snippets/

rm -f /etc/nginx/sites-enabled/default

for conf in nelo-vitrine nelo-api nelo-app nelo-admin nelo-dl; do
    ln -sf /etc/nginx/sites-available/$conf /etc/nginx/sites-enabled/$conf
done
```

Génère les paramètres Diffie-Hellman (sécurité SSL) :
```bash
openssl dhparam -out /etc/nginx/dhparam.pem 2048
```
> ⏳ Ça prend 1–3 minutes. C'est normal.

Crée les dossiers web :
```bash
mkdir -p /var/www/nelo.tv /var/www/nelo-app /var/www/dl.nelo.tv /var/www/certbot
chown -R www-data:www-data /var/www/
```

---

## PARTIE 7 — VPS : SSL (Certificats HTTPS)

### Étape 20 — Vérifier que le DNS est prêt

🖥️ **VPS**

```bash
dig nelo.tv A +short
dig api.nelo.tv A +short
dig app.nelo.tv A +short
dig admin.nelo.tv A +short
dig dl.nelo.tv A +short
```

✅ Toutes les commandes doivent afficher l'IP de ton VPS. Si une ne répond pas encore, attends et réessaie.

---

### Étape 21 — Obtenir les certificats SSL

🖥️ **VPS**

Nginx doit tourner en mode HTTP temporaire pour la vérification. Configure-le :

```bash
cat > /etc/nginx/sites-enabled/acme-temp <<'EOF'
server {
    listen 80;
    server_name nelo.tv www.nelo.tv api.nelo.tv app.nelo.tv admin.nelo.tv dl.nelo.tv;
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    location / { return 200 "OK"; }
}
EOF

nginx -t && systemctl reload nginx
```

Maintenant lance Certbot pour chaque domaine :

```bash
certbot certonly --webroot --webroot-path /var/www/certbot \
  --email contact@nelo.tv --agree-tos --no-eff-email \
  -d nelo.tv -d www.nelo.tv
```

```bash
certbot certonly --webroot --webroot-path /var/www/certbot \
  --email contact@nelo.tv --agree-tos --no-eff-email \
  -d api.nelo.tv
```

```bash
certbot certonly --webroot --webroot-path /var/www/certbot \
  --email contact@nelo.tv --agree-tos --no-eff-email \
  -d app.nelo.tv
```

```bash
certbot certonly --webroot --webroot-path /var/www/certbot \
  --email contact@nelo.tv --agree-tos --no-eff-email \
  -d admin.nelo.tv
```

```bash
certbot certonly --webroot --webroot-path /var/www/certbot \
  --email contact@nelo.tv --agree-tos --no-eff-email \
  -d dl.nelo.tv
```

✅ Pour chaque domaine tu dois voir : `Successfully received certificate.`

Supprime la config temporaire et active les vraies :
```bash
rm /etc/nginx/sites-enabled/acme-temp
nginx -t && systemctl reload nginx
```

---

### Étape 22 — Renouvellement automatique SSL

🖥️ **VPS**

```bash
crontab -e
```

Un éditeur s'ouvre. Va à la fin du fichier et ajoute cette ligne :
```
0 3 * * * certbot renew --quiet --nginx --post-hook "systemctl reload nginx"
```

Sauvegarde et quitte (`Ctrl+O`, Entrée, `Ctrl+X` si nano).

> Ça renouvelle automatiquement les certificats tous les jours à 3h du matin si besoin.

---

### Étape 23 — Créer le mot de passe admin (HTTP Basic Auth)

🖥️ **VPS**

```bash
htpasswd -c /etc/nginx/.htpasswd-admin admin
```

Il demande un mot de passe. Choisis-en un fort et note-le.

```bash
chmod 640 /etc/nginx/.htpasswd-admin
chown root:www-data /etc/nginx/.htpasswd-admin
```

---

## PARTIE 8 — VPS : Pare-feu

### Étape 24 — Configurer UFW

🖥️ **VPS**

```bash
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
ufw status
```

✅ **VÉRIFIE** — Tu dois voir :
```
Status: active
22/tcp    ALLOW
80/tcp    ALLOW
443/tcp   ALLOW
```

---

## PARTIE 9 — Vérifications finales

### Étape 25 — Tester tous les domaines

💻 **TON MAC** ou 🌐 **NAVIGATEUR**

```bash
curl -I https://nelo.tv
```
✅ Tu dois voir `HTTP/2 200`

```bash
curl -I https://api.nelo.tv
```
✅ Tu dois voir `HTTP/2 200` ou `404` (normal si pas de route `/`)

Dans ton navigateur :
- https://nelo.tv → landing page Nelo.tv ✅
- https://app.nelo.tv → interface back-office ✅
- https://dl.nelo.tv → page de téléchargement ✅
- https://admin.nelo.tv → demande user + mot de passe (HTTP Basic) ✅

---

### Étape 26 — Vérifier les services

🖥️ **VPS**

```bash
# Tous les processus Node.js actifs
pm2 status

# Nginx actif
systemctl status nginx

# PostgreSQL actif
systemctl status postgresql

# Redis actif
systemctl status redis-server

# Logs en temps réel API
pm2 logs nelo-api --lines 20

# Logs Nginx
tail -f /var/log/nginx/api-access.log
```

---

## PARTIE 10 — Android TV : Builder l'APK

### Étape 27 — Ouvrir le projet Android

💻 **TON MAC**

1. Ouvre **Android Studio**
2. File → Open → navigue vers `~/Desktop/claude/nelo.tv/android`
3. Attends que Gradle synchronise (peut prendre 5–10 minutes la première fois)

---

### Étape 28 — Créer le keystore (signature APK)

> **C'est quoi un keystore ?** C'est un fichier qui contient ta clé privée de signature. L'APK doit être signé pour être installé sur Android TV / Fire TV.

💻 **TON MAC** — Dans le Terminal :

```bash
cd ~/Desktop/claude/nelo.tv/android/app
mkdir -p keystore

keytool -genkey -v \
  -keystore keystore/release.keystore \
  -alias nelo \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Il pose des questions :
- `Enter keystore password:` → choisis un mot de passe fort (note-le !)
- `Re-enter new password:` → répète
- `What is your first and last name?` → ton nom
- `What is your organizational unit?` → `Nelo.tv`
- `What is your organization?` → `Nelo.tv`
- `What is your City or Locality?` → ta ville
- `What is your State or Province?` → ton pays
- `What is the two-letter country code?` → `FR`
- Confirme avec `yes`

⚠️ **ATTENTION** — Ce fichier `keystore/release.keystore` est **PRÉCIEUX**. Sans lui, tu ne peux pas mettre à jour l'app. Garde une copie dans un endroit sûr (iCloud, clé USB).

---

### Étape 29 — Builder l'APK signé

💻 **TON MAC** — Dans le Terminal :

```bash
cd ~/Desktop/claude/nelo.tv/android

export KEYSTORE_PATH=app/keystore/release.keystore
export KEYSTORE_PASS=TON_MOT_DE_PASSE_KEYSTORE
export KEY_ALIAS=nelo
export KEY_PASS=TON_MOT_DE_PASSE_KEYSTORE

./gradlew assembleRelease
```

⏳ Attend 3–10 minutes.

✅ **VÉRIFIE** — Tu dois voir `BUILD SUCCESSFUL`. L'APK est ici :
```
app/build/outputs/apk/release/app-release.apk
```

---

### Étape 30 — Uploader l'APK sur le serveur

💻 **TON MAC**

```bash
scp ~/Desktop/claude/nelo.tv/android/app/build/outputs/apk/release/app-release.apk \
  root@IP_DE_TON_VPS:/var/www/dl.nelo.tv/nelo-tv-latest.apk
```

✅ **VÉRIFIE** — Dans ton navigateur : `https://dl.nelo.tv/nelo-tv-latest.apk`
Le fichier doit se télécharger automatiquement.

---

## PARTIE 11 — iOS / tvOS : App Store

### Étape 31 — Préparer les métadonnées App Store

Avant de soumettre, prépare dans un dossier :
- **Screenshots iPhone** : 6.7" et 6.1" (résolution exacte requise par Apple)
- **Screenshots Apple TV** : 1920×1080 ou 3840×2160
- **Icône app** : 1024×1024 px, pas de transparence, pas de coins arrondis
- **Description** (max 4000 caractères) en français
- **Mots-clés** (max 100 caractères) : `lecteur IPTV,M3U,Apple TV,Xtream,flux multimédia`
- **URL de support** : `https://nelo.tv`

---

### Étape 32 — Créer l'app dans App Store Connect

🌐 **NAVIGATEUR** — Sur https://appstoreconnect.apple.com

1. Clic sur `+` → **New App**
2. Platforms : cochez **iOS** et **tvOS**
3. Name : `Nelo.tv`
4. Primary Language : `French`
5. Bundle ID : `tv.nelo.app` (le même que dans le projet Xcode)
6. SKU : `nelotvapp` (identifiant interne, pas visible publiquement)
7. User Access : Full Access
8. Clic **Create**

---

### Étape 33 — Builder et archiver depuis Xcode

💻 **TON MAC** — Dans Xcode :

1. Ouvre `~/Desktop/claude/nelo.tv/ios/` dans Xcode (ou `tvos/` pour l'app tvOS)
2. En haut à gauche, sélectionne la cible :
   - Pour iPhone : `NeloTV (iPhone)` → sélectionne "Any iOS Device (arm64)"
   - Pour Apple TV : `NeloTV (tvOS)` → sélectionne "Any tvOS Device (arm64)"
3. Menu **Product** → **Archive**
4. ⏳ Attends la compilation (5–15 minutes)
5. L'**Organizer** s'ouvre automatiquement
6. Clique sur **Distribute App**
7. Choisis **App Store Connect** → Next
8. Upload → Next → Next → **Upload**

✅ L'archive est envoyée à Apple. Attends 15–30 minutes.

---

### Étape 34 — Soumettre pour review

🌐 **NAVIGATEUR** — Sur App Store Connect

1. Va dans ton app → **TestFlight** pour tester d'abord (recommandé)
   - Ou directement dans **App Store** → Submission
2. Sélectionne le build qui vient d'arriver
3. Remplis toutes les informations :
   - Screenshots (obligatoire)
   - Description
   - Mots-clés
   - Classification d'âge (4+)
   - Prix (Gratuit)
4. Clique **Submit for Review**

⏳ Apple prend généralement **1–3 jours ouvrés** pour la review.

---

## PARTIE 12 — Maintenance courante

### Mettre à jour le code

💻 **TON MAC**

```bash
cd ~/Desktop/claude/nelo.tv
# Fais tes modifications
git add .
git commit -m "Description des changements"
git push
```

🖥️ **VPS**

```bash
cd /opt/nelo.tv
git pull
npm install          # si tu as ajouté des dépendances
pm2 restart all
```

---

### Mettre à jour l'APK

1. Fais les modifs dans Android Studio
2. Re-build : `./gradlew assembleRelease`
3. Re-upload : `scp ... root@IP:/var/www/dl.nelo.tv/nelo-tv-latest.apk`

---

### Voir les logs en cas de problème

🖥️ **VPS**

```bash
# Logs de l'API
pm2 logs nelo-api

# Logs d'erreur Nginx
tail -f /var/log/nginx/error.log

# Logs d'accès API
tail -f /var/log/nginx/api-access.log

# État général
pm2 status
systemctl status nginx postgresql redis-server
```

---

### Redémarrer après une mise à jour serveur

🖥️ **VPS**

```bash
reboot
```

Après redémarrage, SSH à nouveau et vérifie :
```bash
pm2 status
systemctl status nginx
```

Tout doit être `online` / `active` automatiquement grâce aux configurations faites plus tôt.

---

## RÉSUMÉ — Ordre d'exécution

```
1.  [ ] Acheter/préparer VPS Ubuntu 24.04
2.  [ ] Configurer DNS (6 enregistrements A)
3.  [ ] Attendre propagation DNS
4.  [ ] Se connecter en SSH
5.  [ ] apt update + installer Node.js, Nginx, PostgreSQL, Redis, PM2
6.  [ ] Créer base de données PostgreSQL
7.  [ ] Copier le code sur le VPS
8.  [ ] Configurer .env pour l'API (port 3000)
9.  [ ] Configurer .env pour le Backoffice (port 3001)
10. [ ] Lancer avec PM2
11. [ ] Déployer les configs Nginx
12. [ ] Générer DH params
13. [ ] Obtenir les certificats SSL (Certbot)
14. [ ] Configurer le pare-feu UFW
15. [ ] Builder le frontend backoffice → copier dans /var/www/nelo-app/
16. [ ] Copier la landing page dans /var/www/nelo.tv/
17. [ ] Tester tous les domaines HTTPS
18. [ ] Créer keystore Android
19. [ ] Builder l'APK signé
20. [ ] Uploader l'APK sur dl.nelo.tv
21. [ ] Préparer métadonnées App Store
22. [ ] Archiver et soumettre l'app iOS/tvOS
```

---

## En cas de problème

| Symptôme | Vérification |
|----------|-------------|
| Site inaccessible | `systemctl status nginx` — `pm2 status` |
| Erreur 502 Bad Gateway | L'app Node.js est arrêtée → `pm2 restart all` |
| Erreur SSL | `certbot certificates` → voir si expiré |
| DNS ne répond pas | Attends encore, ou `dig nelo.tv A +short` |
| APK ne se télécharge pas | `ls -la /var/www/dl.nelo.tv/` — le fichier est là ? |
| PostgreSQL erreur | `systemctl status postgresql` → `journalctl -u postgresql -n 50` |

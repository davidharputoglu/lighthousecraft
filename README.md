<p align="center">
  <img src="web/public/logo.png" alt="LighthouseCraft logo" width="180" />
</p>

# LighthouseCraft

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
[![AGPL-3.0](https://www.gnu.org/graphics/agplv3-155x51.png)](https://www.gnu.org/licenses/agpl-3.0.html)

**English** | [Français](#français) | [Türkçe](#türkçe)

LighthouseCraft is a desktop and web application that creates and manages your own Minecraft
servers (Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge and proxies such as
Velocity, Waterfall and BungeeCord). It downloads the official server files for you, starts and
stops the server, shows the live console, edits settings, and manages players and plugins.

Created by David HARPUTOGLU (with AI assistance). Licensed under **AGPL-3.0-only**.

## Features

- 11 server types: Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge, Velocity, Waterfall, BungeeCord.
- Guided creation wizard: version, memory, world, port and access mode.
- Port checks and memory recommendations based on your machine.
- Automatic Java detection, plus portable Java (Eclipse Temurin) download on demand.
- Minecraft EULA acceptance screen before the first start.
- Live console, server commands, start, stop and crash diagnostics.
- Settings editor for `server.properties`, memory and JVM arguments.
- Whitelist and operator management.
- Plugin browser powered by Modrinth.
- Interface in 7 languages: ‏Français, English, Italiano, Português, Español, Türkçe and ‏العربية (with RTL layout).
- Windows installer (setup and portable), Linux packages (AppImage, deb, rpm, tar.gz) and Docker image.
- Automatic updates from GitHub Releases: Windows installer, Linux AppImage, Ubuntu deb and Fedora rpm (the portable version and the tar.gz archive do not update automatically).
- Local web interface with optional custom hostname for the browser.
- Desktop app settings: interface language, server folder, interface port, server port and browser name.

## Download and install

Download the files from the [Releases](https://github.com/davidharputoglu/lighthousecraft/releases/latest) page. Pick the file that matches your system.

### Windows (x64)

#### Installer — `lighthousecraft-<version>-setup-x64.exe`

1. Double-click the downloaded `.exe` file.
2. Follow the wizard. You can choose the interface language, the server folder, the interface port, the server port and an optional browser hostname.
3. Start LighthouseCraft from the desktop shortcut or the Start menu. You can change these settings later in the application settings.

Automatic updates are supported.

#### Portable version — `lighthousecraft-<version>-portable-x64.exe`

1. Download the file and put it in a folder of your choice.
2. Double-click it to start the application. No installation is needed.

The portable version does not update automatically.

### Linux (x64)

#### AppImage — `lighthousecraft-<version>-x86_64.AppImage`

```bash
chmod +x lighthousecraft-<version>-x86_64.AppImage
./lighthousecraft-<version>-x86_64.AppImage
```

No installation is needed. On some systems, install FUSE 2 first (`sudo apt install libfuse2` on Debian/Ubuntu or `sudo dnf install fuse-libs` on Fedora) or run `./lighthousecraft-<version>-x86_64.AppImage --appimage-extract-and-run`.

Automatic updates are supported.

#### Debian package — `lighthousecraft-<version>-amd64.deb` (Debian, Ubuntu, Linux Mint and derivatives)

```bash
sudo apt install ./lighthousecraft-<version>-amd64.deb
```

Start LighthouseCraft from the applications menu or with `lighthousecraft`.

Automatic updates are supported.

#### RPM package — `lighthousecraft-<version>-x86_64.rpm` (Fedora, RHEL, Rocky Linux, AlmaLinux, openSUSE and derivatives)

```bash
sudo dnf install ./lighthousecraft-<version>-x86_64.rpm
```

On openSUSE, use `sudo zypper install ./lighthousecraft-<version>-x86_64.rpm`. Start LighthouseCraft from the applications menu or with `lighthousecraft`.

Automatic updates are supported.

#### Archive — `lighthousecraft-<version>-x64.tar.gz`

```bash
tar -xzf lighthousecraft-<version>-x64.tar.gz
cd lighthousecraft-<version>-x64
./lighthousecraft
```

No installation is needed. The archive does not update automatically.

### Custom Linux install script — `install.sh`

Download `install.sh` from the release and run:

```bash
bash install.sh
```

The script detects your distribution and lets you choose:

- on Debian/Ubuntu and derivatives: `.deb` package, AppImage or source code;
- on Fedora/RHEL and derivatives: `.rpm` package, AppImage or source code;
- on other distributions: AppImage or source code.

You can skip the menu with `bash install.sh --type deb`, `--type rpm`, `--type appimage` or `--type source`. Add `--version X.Y.Z` to install a specific version. The source code install needs Node.js 22 or later: it builds the application and creates a `lighthousecraft` command that starts the web interface at <http://127.0.0.1:8787>.

### Docker

```bash
docker compose up -d --build
```

Then open <http://127.0.0.1:8787>. Server data is stored in the `lighthousecraft-data` volume (`/data` in the container). The web interface has no password: keep it on your local network or behind a VPN.

## Development

Requirements: Node.js 22 or later and npm.

```bash
npm ci              # install dependencies
npm run dev         # start API and web interface in development mode
npm run desktop     # build and start the desktop application
npm run build       # build the web interface and the server
npm run check       # TypeScript checks for server, web and desktop
npm run dist:win    # build the Windows installers (Windows)
npm run dist:linux  # build the Linux packages (Linux)
```

The project is an npm workspace with three packages: `server` (Express API), `web` (React/Vite interface) and `desktop` (Electron application). See `Dockerfile` and `docker-compose.yml` for the container build.

## License and credits

Copyright (C) 2026 David HARPUTOGLU (with AI assistance) &lt;kasparof57@gmail.com&gt;.

This program is free software: you can redistribute it and/or modify it under the terms of the **GNU Affero General Public License, version 3 only (AGPL-3.0-only)**. See [LICENSE](LICENSE) for the full license text and [NOTICE](NOTICE) for the copyright notice.

- You may use, study, modify and share this software.
- If you distribute the software, or make a modified version available over a network (website, API, online service), you must keep the same license, publish the corresponding source code, and keep the author notices.
- There is **no warranty**, to the extent permitted by law.

## Disclaimer

- LighthouseCraft is **not affiliated with, sponsored by or endorsed by Mojang Studios or Microsoft**.
- **Minecraft** is a trademark of Mojang Studios / Microsoft. All other product names, server software names and trademarks belong to their respective owners.
- This application **does not include Minecraft game files or server files**. It downloads the official server software from its official sources (for example Mojang, PaperMC, PurpurMC, Fabric, QuiltMC, MinecraftForge, NeoForged, SpigotMC) and plugins from Modrinth. Each downloaded component stays under its own license and terms. You are responsible for accepting the Minecraft EULA and for following the rules of each downloaded software.
- Third-party dependencies (Electron, React, Express, Vite, TypeScript, esbuild, Electron Builder and others) are distributed under their own licenses. See `package.json`, `package-lock.json` and the respective lockfiles/packages for details.
- The application is provided **as is**, without warranty of any kind. You are responsible for your servers, your worlds, your data and the law in your country. Make backups.
- The web interface has **no password**. It listens on `127.0.0.1` by default. Do not expose it directly to the Internet; use a local network or a VPN.

---

## Français

LighthouseCraft est une application de bureau et web qui crée et gère tes propres serveurs Minecraft (Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge et proxys comme Velocity, Waterfall et BungeeCord). Elle télécharge les fichiers officiels des serveurs, démarre et arrête le serveur, affiche la console en direct, modifie les paramètres et gère les joueurs et les plugins.

Créée par David HARPUTOGLU (aidé par IA). Publiée sous licence **AGPL-3.0-only**.

### Fonctionnalités

- 11 types de serveurs : Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge, Velocity, Waterfall, BungeeCord.
- Assistant de création : version, mémoire, monde, port et accès.
- Vérification des ports et conseil de mémoire selon la machine.
- Détection automatique de Java et installation de Java portable (Eclipse Temurin) à la demande.
- Écran d'acceptation du contrat Minecraft (EULA) avant le premier démarrage.
- Console en direct, commandes du serveur, démarrage, arrêt et diagnostic des plantages.
- Modification de `server.properties`, de la mémoire et des arguments Java.
- Gestion de la liste blanche et des opérateurs.
- Catalogue de plugins alimenté par Modrinth.
- Interface en 7 langues : français, anglais, italien, portugais, espagnol, turc et arabe (avec mise en page de droite à gauche).
- Installateur Windows (installation et portable), paquets Linux (AppImage, deb, rpm, tar.gz) et image Docker.
- Mise à jour automatique depuis GitHub Releases : installateur Windows, AppImage Linux, paquet deb Ubuntu et paquet rpm Fedora (la version portable et l'archive tar.gz ne se mettent pas à jour automatiquement).
- Interface web locale, avec un nom personnalisé possible pour le navigateur.
- Réglages de l'application : langue, dossier des serveurs, port de l'interface, port des serveurs et nom du navigateur.

### Téléchargement et installation

Télécharge les fichiers depuis la page [Releases](https://github.com/davidharputoglu/lighthousecraft/releases/latest). Choisis le fichier qui correspond à ton système.

### Windows (x64)

#### Installateur — `lighthousecraft-<version>-setup-x64.exe`

1. Double-clique sur le fichier `.exe` téléchargé.
2. Suis l'assistant. Tu peux choisir la langue de l'interface, le dossier des serveurs, le port de l'interface, le port des serveurs et un nom de navigateur facultatif.
3. Lance LighthouseCraft depuis le raccourci du bureau ou le menu Démarrer. Tu peux changer ces réglages plus tard dans les réglages de l'application.

La mise à jour automatique est prise en charge.

#### Version portable — `lighthousecraft-<version>-portable-x64.exe`

1. Télécharge le fichier et place-le dans un dossier de ton choix.
2. Double-clique dessus pour lancer l'application. Aucune installation n'est nécessaire.

La version portable ne se met pas à jour automatiquement.

### Linux (x64)

#### AppImage — `lighthousecraft-<version>-x86_64.AppImage`

```bash
chmod +x lighthousecraft-<version>-x86_64.AppImage
./lighthousecraft-<version>-x86_64.AppImage
```

Aucune installation n'est nécessaire. Sur certains systèmes, installe d'abord FUSE 2 (`sudo apt install libfuse2` sur Debian/Ubuntu ou `sudo dnf install fuse-libs` sur Fedora) ou lance `./lighthousecraft-<version>-x86_64.AppImage --appimage-extract-and-run`.

La mise à jour automatique est prise en charge.

#### Paquet Debian — `lighthousecraft-<version>-amd64.deb` (Debian, Ubuntu, Linux Mint et dérivés)

```bash
sudo apt install ./lighthousecraft-<version>-amd64.deb
```

Lance LighthouseCraft depuis le menu des applications ou avec la commande `lighthousecraft`.

La mise à jour automatique est prise en charge.

#### Paquet RPM — `lighthousecraft-<version>-x86_64.rpm` (Fedora, RHEL, Rocky Linux, AlmaLinux, openSUSE et dérivés)

```bash
sudo dnf install ./lighthousecraft-<version>-x86_64.rpm
```

Sur openSUSE, utilise `sudo zypper install ./lighthousecraft-<version>-x86_64.rpm`. Lance LighthouseCraft depuis le menu des applications ou avec la commande `lighthousecraft`.

La mise à jour automatique est prise en charge.

#### Archive — `lighthousecraft-<version>-x64.tar.gz`

```bash
tar -xzf lighthousecraft-<version>-x64.tar.gz
cd lighthousecraft-<version>-x64
./lighthousecraft
```

Aucune installation n'est nécessaire. L'archive ne se met pas à jour automatiquement.

### Installation personnalisée Linux — `install.sh`

Télécharge `install.sh` depuis la release puis lance :

```bash
bash install.sh
```

Le script détecte ta distribution et te propose :

- sur Debian/Ubuntu et dérivés : le paquet `.deb`, l'AppImage ou le code source ;
- sur Fedora/RHEL et dérivés : le paquet `.rpm`, l'AppImage ou le code source ;
- sur les autres distributions : l'AppImage ou le code source.

Tu peux éviter le menu avec `bash install.sh --type deb`, `--type rpm`, `--type appimage` ou `--type source`. Ajoute `--version X.Y.Z` pour installer une version précise. L'installation depuis le code source demande Node.js 22 ou plus récent : elle construit l'application et crée une commande `lighthousecraft` qui lance l'interface web sur <http://127.0.0.1:8787>.

### Docker

```bash
docker compose up -d --build
```

Puis ouvre <http://127.0.0.1:8787>. Les données des serveurs sont dans le volume `lighthousecraft-data` (`/data` dans le conteneur). L'interface web n'a pas de mot de passe : garde-la sur ton réseau local ou derrière un VPN.

### Développement

Prérequis : Node.js 22 ou plus récent et npm.

```bash
npm ci              # installer les dépendances
npm run dev         # lancer l'API et l'interface web en mode développement
npm run desktop     # construire et lancer l'application de bureau
npm run build       # construire l'interface web et le serveur
npm run check       # vérifications TypeScript (serveur, web, bureau)
npm run dist:win    # construire les installateurs Windows (Windows)
npm run dist:linux  # construire les paquets Linux (Linux)
```

Le projet est un espace de travail npm avec trois paquets : `server` (API Express), `web` (interface React/Vite) et `desktop` (application Electron). Voir `Dockerfile` et `docker-compose.yml` pour la construction du conteneur.

### Licence et crédits

Copyright (C) 2026 David HARPUTOGLU (aidé par IA) &lt;kasparof57@gmail.com&gt;.

Ce logiciel est libre : tu peux le redistribuer et/ou le modifier selon les termes de la **licence publique générale Affero GNU, version 3 uniquement (AGPL-3.0-only)**. Le texte complet est dans [LICENSE](LICENSE) et la mention de copyright dans [NOTICE](NOTICE).

- Tu peux utiliser, étudier, modifier et partager ce logiciel.
- Si tu diffuses le logiciel ou une version modifiée, y compris par un service en ligne (site web, API), tu dois garder la même licence, publier le code source correspondant et conserver les mentions de l'auteur.
- Il n'y a **aucune garantie**, dans la limite permise par la loi.

### Avertissement (disclaimer)

- LighthouseCraft n'est **pas affilié à Mojang Studios ni à Microsoft, et n'est ni sponsorisé ni approuvé par eux**.
- **Minecraft** est une marque de Mojang Studios / Microsoft. Tous les autres noms de produits, de logiciels de serveur et de marques appartiennent à leurs propriétaires respectifs.
- Cette application **n'inclut aucun fichier de jeu Minecraft ni fichier de serveur**. Elle télécharge les logiciels serveur officiels depuis leurs sources officielles (par exemple Mojang, PaperMC, PurpurMC, Fabric, QuiltMC, MinecraftForge, NeoForged, SpigotMC) et les plugins depuis Modrinth. Chaque composant téléchargé reste soumis à sa propre licence et à ses conditions. Il te revient d'accepter le contrat Minecraft (EULA) et de respecter les règles de chaque logiciel téléchargé.
- Les dépendances tierces (Electron, React, Express, Vite, TypeScript, esbuild, Electron Builder, etc.) sont distribuées sous leurs propres licences. Voir `package.json`, `package-lock.json` et les paquets concernés.
- L'application est fournie **telle quelle**, sans garantie d'aucune sorte. Tu es responsable de tes serveurs, de tes mondes, de tes données et du respect de la loi de ton pays. Fais des sauvegardes.
- L'interface web n'a **pas de mot de passe**. Elle écoute sur `127.0.0.1` par défaut. Ne l'expose pas directement sur Internet ; utilise un réseau local ou un VPN.

---

## Türkçe

LighthouseCraft, kendi Minecraft sunucularınızı (Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge ve Velocity, Waterfall, BungeeCord gibi proxy'ler) oluşturup yönetmeniz için masaüstü ve web uygulamasıdır. Resmî sunucu dosyalarını sizin için indirir, sunucuyu başlatıp durdurur, canlı konsolu gösterir, ayarları düzenler; oyuncuları ve eklentileri yönetir.

David HARPUTOGLU tarafından (yapay zekâ desteğiyle) geliştirildi. **AGPL-3.0-only** lisansı ile yayımlanmıştır.

### Özellikler

- 11 sunucu türü: Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge, Velocity, Waterfall, BungeeCord.
- Adım adım oluşturma sihirbazı: sürüm, bellek, dünya, port ve erişim.
- Port denetimi ve bilgisayarınıza göre bellek önerisi.
- Java'nın otomatik algılanması ve istek üzerine taşınabilir Java (Eclipse Temurin) indirme.
- İlk başlatmadan önce Minecraft sözleşmesi (EULA) onay ekranı.
- Canlı konsol, sunucu komutları, başlatma, durdurma ve çökme teşhisi.
- `server.properties`, bellek ve JVM bağımsız değişkenlerini düzenleme.
- Beyaz liste ve operatör yönetimi.
- Modrinth üzerinden eklenti tarayıcısı.
- 7 dilde arayüz: Türkçe, Fransızca, İngilizce, İtalyanca, Portekizce, İspanyolca ve Arapça (sağdan sola düzen ile).
- Windows kurulum dosyası (kurulum ve taşınabilir), Linux paketleri (AppImage, deb, rpm, tar.gz) ve Docker imajı.
- GitHub Releases üzerinden otomatik güncelleme: Windows kurulumu, Linux AppImage, Ubuntu deb ve Fedora rpm (taşınabilir sürüm ve tar.gz arşivi otomatik güncellenmez).
- Yerel web arayüzü; tarayıcı için isteğe bağlı özel alan adı.
- Uygulama ayarları: arayüz dili, sunucu klasörü, arayüz portu, sunucu portu ve tarayıcı adı.

### İndirme ve kurulum

Dosyaları [Releases](https://github.com/davidharputoglu/lighthousecraft/releases/latest) sayfasından indirin. Sisteminize uygun dosyayı seçin.

### Windows (x64)

#### Kurulum — `lighthousecraft-<version>-setup-x64.exe`

1. İndirilen `.exe` dosyasına çift tıklayın.
2. Sihirbazı izleyin. Arayüz dilini, sunucu klasörünü, arayüz portunu, sunucu portunu ve isteğe bağlı tarayıcı alan adını seçebilirsiniz.
3. LighthouseCraft'ı masaüstü kısayolundan veya Başlat menüsünden başlatın. Bu ayarları daha sonra uygulama ayarlarından değiştirebilirsiniz.

Otomatik güncelleme desteklenir.

#### Taşınabilir sürüm — `lighthousecraft-<version>-portable-x64.exe`

1. Dosyayı indirin ve istediğiniz bir klasöre koyun.
2. Uygulamayı başlatmak için çift tıklayın. Kurulum gerekmez.

Taşınabilir sürüm otomatik güncellenmez.

### Linux (x64)

#### AppImage — `lighthousecraft-<version>-x86_64.AppImage`

```bash
chmod +x lighthousecraft-<version>-x86_64.AppImage
./lighthousecraft-<version>-x86_64.AppImage
```

Kurulum gerekmez. Bazı sistemlerde önce FUSE 2 kurun (`sudo apt install libfuse2` Debian/Ubuntu'da veya `sudo dnf install fuse-libs` Fedora'da) ya da `./lighthousecraft-<version>-x86_64.AppImage --appimage-extract-and-run` komutunu çalıştırın.

Otomatik güncelleme desteklenir.

#### Debian paketi — `lighthousecraft-<version>-amd64.deb` (Debian, Ubuntu, Linux Mint ve türevleri)

```bash
sudo apt install ./lighthousecraft-<version>-amd64.deb
```

LighthouseCraft'ı uygulamalar menüsünden veya `lighthousecraft` komutuyla başlatın.

Otomatik güncelleme desteklenir.

#### RPM paketi — `lighthousecraft-<version>-x86_64.rpm` (Fedora, RHEL, Rocky Linux, AlmaLinux, openSUSE ve türevleri)

```bash
sudo dnf install ./lighthousecraft-<version>-x86_64.rpm
```

openSUSE'de `sudo zypper install ./lighthousecraft-<version>-x86_64.rpm` komutunu kullanın. LighthouseCraft'ı uygulamalar menüsünden veya `lighthousecraft` komutuyla başlatın.

Otomatik güncelleme desteklenir.

#### Arşiv — `lighthousecraft-<version>-x64.tar.gz`

```bash
tar -xzf lighthousecraft-<version>-x64.tar.gz
cd lighthousecraft-<version>-x64
./lighthousecraft
```

Kurulum gerekmez. Arşiv otomatik güncellenmez.

### Linux özel kurulum betiği — `install.sh`

Sürümden `install.sh` dosyasını indirin ve çalıştırın:

```bash
bash install.sh
```

Betik dağıtımınızı algılar ve size seçenekler sunar:

- Debian/Ubuntu ve türevlerinde: `.deb` paketi, AppImage veya kaynak kodu;
- Fedora/RHEL ve türevlerinde: `.rpm` paketi, AppImage veya kaynak kodu;
- diğer dağıtımlarda: AppImage veya kaynak kodu.

Menüyü atlamak için `bash install.sh --type deb`, `--type rpm`, `--type appimage` veya `--type source` kullanın. Belirli bir sürümü kurmak için `--version X.Y.Z` ekleyin. Kaynak koddan kurulum Node.js 22 veya üstünü gerektirir: uygulamayı derler ve web arayüzünü <http://127.0.0.1:8787> adresinde başlatan bir `lighthousecraft` komutu oluşturur.

### Docker

```bash
docker compose up -d --build
```

Ardından <http://127.0.0.1:8787> adresini açın. Sunucu verileri `lighthousecraft-data` biriminde (`/data` klasörü) saklanır. Web arayüzünde parola yoktur: yerel ağınızda veya bir VPN arkasında tutun.

### Geliştirme

Gereksinimler: Node.js 22 veya üstü ve npm.

```bash
npm ci              # bağımlılıkları yükle
npm run dev         # API ve web arayüzünü geliştirme modunda başlat
npm run desktop     # masaüstü uygulamasını derle ve başlat
npm run build       # web arayüzünü ve sunucuyu derle
npm run check       # TypeScript denetimleri (sunucu, web, masaüstü)
npm run dist:win    # Windows kurulum dosyalarını derle (Windows)
npm run dist:linux  # Linux paketlerini derle (Linux)
```

Proje üç paketli bir npm çalışma alanıdır: `server` (Express API), `web` (React/Vite arayüzü) ve `desktop` (Electron uygulaması). Kapsayıcı derlemesi için `Dockerfile` ve `docker-compose.yml` dosyalarına bakın.

### Lisans ve katkılar

Telif hakkı (C) 2026 David HARPUTOGLU (yapay zekâ desteğiyle) &lt;kasparof57@gmail.com&gt;.

Bu yazılım özgürdür: **GNU Affero Genel Kamu Lisansı, yalnızca 3. sürüm (AGPL-3.0-only)** koşulları altında yeniden dağıtabilir ve/veya değiştirebilirsiniz. Lisansın tam metni [LICENSE](LICENSE) dosyasında, telif bildirimi [NOTICE](NOTICE) dosyasındadır.

- Bu yazılımı kullanabilir, inceleyebilir, değiştirebilir ve paylaşabilirsiniz.
- Yazılımı dağıtırsanız veya değiştirilmiş bir sürümü ağ üzerinden (web sitesi, API, çevrimiçi hizmet) sunarsanız aynı lisansı korumanız, ilgili kaynak kodunu yayımlamanız ve yazar bildirimlerini saklamanız gerekir.
- Yasanın izin verdiği ölçüde **hiçbir garanti yoktur**.

### Sorumluluk reddi (disclaimer)

- LighthouseCraft, **Mojang Studios veya Microsoft ile bağlantılı değildir; onlar tarafından desteklenmez ve onaylanmaz**.
- **Minecraft**, Mojang Studios / Microsoft'un tescilli markasıdır. Diğer tüm ürün adları, sunucu yazılımı adları ve markalar ilgili sahiplerine aittir.
- Bu uygulama **Minecraft oyun dosyaları veya sunucu dosyaları içermez**. Resmî sunucu yazılımlarını resmî kaynaklarından (örneğin Mojang, PaperMC, PurpurMC, Fabric, QuiltMC, MinecraftForge, NeoForged, SpigotMC) ve eklentileri Modrinth'ten indirir. İndirilen her bileşen kendi lisansına ve koşullarına tabidir. Minecraft EULA'sını kabul etmek ve indirilen her yazılımın kurallarına uymak sizin sorumluluğunuzdadır.
- Üçüncü taraf bağımlılıklar (Electron, React, Express, Vite, TypeScript, esbuild, Electron Builder vb.) kendi lisanslarıyla dağıtılır. Ayrıntılar için `package.json`, `package-lock.json` ve ilgili paketlere bakın.
- Uygulama **olduğu gibi**, hiçbir garanti olmadan sunulur. Sunucularınızdan, dünyalarınızdan, verilerinizden ve ülkenizin yasalarına uymaktan siz sorumlusunuz. Yedek alın.
- Web arayüzünde **parola yoktur**. Varsayılan olarak `127.0.0.1` adresinde dinler. Doğrudan İnternet'e açmayın; yerel ağ veya VPN kullanın.

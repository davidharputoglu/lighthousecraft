#!/usr/bin/env bash
# LighthouseCraft — installation personnalisée sous Linux.
# Détecte la distribution (Debian/Ubuntu ou Fedora/RHEL) et propose :
#   - le paquet natif (.deb ou .rpm)
#   - l'AppImage (sans installation)
#   - l'installation depuis le code source (Node.js 22+ requis)
#
# Usage :
#   bash install.sh
#   bash install.sh --type deb|rpm|appimage|source [--version X.Y.Z]

set -euo pipefail

REPO="davidharputoglu/lighthousecraft"
REPO_URL="https://github.com/${REPO}"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
BIN_DIR="$HOME/.local/bin"
APP_DIR="$DATA_HOME/lighthousecraft"
SRC_DIR="$APP_DIR/source"

TYPE=""
VERSION=""

usage() {
  cat <<'EOF'
LighthouseCraft — installation personnalisée sous Linux

Usage :
  bash install.sh
  bash install.sh --type deb|rpm|appimage|source [--version X.Y.Z]

Options :
  --type TYPE       Installer sans menu : deb, rpm, appimage ou source
  --version X.Y.Z   Version à installer (par défaut : la dernière release)
  -h, --help        Afficher cette aide

Le paquet .deb est proposé sur Debian/Ubuntu et dérivés.
Le paquet .rpm est proposé sur Fedora/RHEL et dérivés.
L'AppImage et le code source sont proposés sur toutes les distributions.
EOF
}

while [ $# -gt 0 ]; do
  case "$1" in
    --type)
      [ $# -ge 2 ] || { echo "Erreur : --type demande une valeur." >&2; exit 1; }
      TYPE="$2"; shift 2 ;;
    --type=*)
      TYPE="${1#*=}"; shift ;;
    --version)
      [ $# -ge 2 ] || { echo "Erreur : --version demande une valeur." >&2; exit 1; }
      VERSION="$2"; shift 2 ;;
    --version=*)
      VERSION="${1#*=}"; shift ;;
    -h|--help)
      usage; exit 0 ;;
    *)
      echo "Erreur : option inconnue « $1 »." >&2
      usage
      exit 1 ;;
  esac
done

die() {
  echo "Erreur : $*" >&2
  exit 1
}

info() {
  echo "==> $*"
}

# --- Détection de la distribution -------------------------------------------

OS_ID=""
OS_LIKE=""
OS_NAME=""
if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
  OS_ID="${ID:-}"
  OS_LIKE="${ID_LIKE:-}"
  OS_NAME="${PRETTY_NAME:-${NAME:-$OS_ID}}"
fi

FAMILY="unknown"
DISTRO_TOKENS="$(printf '%s %s' "$OS_ID" "$OS_LIKE" | tr '[:upper:]' '[:lower:]')"
for token in $DISTRO_TOKENS; do
  case "$token" in
    debian|ubuntu|linuxmint|mint|pop|raspbian|elementary|zorin|mx|deepin|kali|neon|pureos|parrot|tuxedo|devuan|lmde)
      FAMILY="debian"; break ;;
    fedora|rhel|centos|rocky|almalinux|alma|ol|oracle|mageia|nobara|ultramarine|bazzite|kinoite|silverblue|sericea|asahi)
      FAMILY="redhat"; break ;;
    suse|opensuse|opensuse-leap|opensuse-tumbleweed|sles|sled)
      FAMILY="suse"; break ;;
  esac
done

PM=""
if [ "$FAMILY" = "debian" ]; then
  if command -v apt-get >/dev/null 2>&1 || command -v apt >/dev/null 2>&1; then PM="apt"; fi
elif [ "$FAMILY" = "redhat" ]; then
  if command -v dnf >/dev/null 2>&1; then PM="dnf"
  elif command -v yum >/dev/null 2>&1; then PM="yum"
  fi
elif [ "$FAMILY" = "suse" ]; then
  if command -v zypper >/dev/null 2>&1; then PM="zypper"; fi
fi

# --- Détection de la version ------------------------------------------------

fetch_text() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -qO- "$1"
  else
    return 1
  fi
}

download() {
  local url="$1" dest="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fL --retry 3 --progress-bar "$url" -o "$dest"
  elif command -v wget >/dev/null 2>&1; then
    wget -O "$dest" "$url"
  else
    die "curl ou wget est nécessaire pour télécharger les fichiers."
  fi
}

if [ -n "$VERSION" ]; then
  TAG="v${VERSION#v}"
  VERSION_NUM="${TAG#v}"
else
  TAG="$(fetch_text "$API_URL" 2>/dev/null | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
  [ -n "$TAG" ] || die "impossible de trouver la dernière version. Vérifie ta connexion ou utilise --version X.Y.Z."
  VERSION_NUM="${TAG#v}"
fi

# --- Choix du mode d'installation -------------------------------------------

echo
echo "LighthouseCraft ${VERSION_NUM} — installation personnalisée"
if [ -n "$OS_NAME" ]; then
  echo "Distribution détectée : ${OS_NAME}"
fi

available_types() {
  case "$FAMILY" in
    debian) echo "deb appimage source" ;;
    redhat|suse) echo "rpm appimage source" ;;
    *) echo "appimage source" ;;
  esac
}

is_available() {
  local wanted="$1" item
  for item in $(available_types); do
    [ "$item" = "$wanted" ] && return 0
  done
  return 1
}

if [ -n "$TYPE" ]; then
  case "$TYPE" in
    deb|rpm|appimage|source) ;;
    *) die "type inconnu « ${TYPE} ». Utilise deb, rpm, appimage ou source." ;;
  esac
  if ! is_available "$TYPE"; then
    die "l'installation de type « ${TYPE} » n'est pas disponible sur cette distribution (${OS_NAME:-inconnue}). Types disponibles : $(available_types)."
  fi
else
  echo
  echo "Comment veux-tu installer LighthouseCraft ?"
  echo
  CHOICES=()
  case "$FAMILY" in
    debian)
      echo "  1) Paquet .deb (recommandé)"
      echo "  2) AppImage (sans installation)"
      echo "  3) Code source (Node.js 22+ requis)"
      echo "  4) Quitter"
      CHOICES=(deb appimage source quit)
      ;;
    redhat|suse)
      echo "  1) Paquet .rpm (recommandé)"
      echo "  2) AppImage (sans installation)"
      echo "  3) Code source (Node.js 22+ requis)"
      echo "  4) Quitter"
      CHOICES=(rpm appimage source quit)
      ;;
    *)
      echo "Distribution non reconnue : seuls l'AppImage et le code source sont proposés."
      echo "  1) AppImage (sans installation)"
      echo "  2) Code source (Node.js 22+ requis)"
      echo "  3) Quitter"
      CHOICES=(appimage source quit)
      ;;
  esac
  echo
  read -r -p "Ton choix [1] : " answer || true
  answer="${answer:-1}"
  case "$answer" in
    1|2|3|4)
      if [ "$answer" -le "${#CHOICES[@]}" ]; then
        TYPE="${CHOICES[$((answer - 1))]}"
      else
        die "choix invalide."
      fi
      ;;
    *)
      die "choix invalide." ;;
  esac
  if [ "$TYPE" = "quit" ]; then
    echo "Installation annulée."
    exit 0
  fi
fi

# --- Outils communs ---------------------------------------------------------

ensure_downloader() {
  if ! command -v curl >/dev/null 2>&1 && ! command -v wget >/dev/null 2>&1; then
    die "curl ou wget est nécessaire pour télécharger les fichiers."
  fi
}

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "$TMP_DIR"; }
trap cleanup EXIT

SUDO=""
need_root() {
  if [ "$(id -u)" -ne 0 ]; then
    if command -v sudo >/dev/null 2>&1; then
      SUDO="sudo"
    else
      die "cette installation demande les droits administrateur (sudo est absent)."
    fi
  fi
}

# --- Installation du paquet .deb --------------------------------------------

install_deb() {
  [ "$FAMILY" = "debian" ] || die "le paquet .deb est réservé à Debian/Ubuntu et dérivés."
  [ -n "$PM" ] || die "apt est introuvable sur cette machine."
  ensure_downloader
  need_root

  local file="lighthousecraft-${VERSION_NUM}-amd64.deb"
  local path="${TMP_DIR}/${file}"
  info "Téléchargement du paquet .deb ${VERSION_NUM}..."
  download "${REPO_URL}/releases/download/${TAG}/${file}" "$path"
  info "Installation du paquet .deb (mot de passe administrateur possible)..."
  if [ "$(id -u)" -eq 0 ]; then
    apt install -y "$path"
  else
    $SUDO apt install -y "$path"
  fi
  echo
  echo "LighthouseCraft ${VERSION_NUM} est installé. Lance-le depuis le menu des applications ou avec la commande : lighthousecraft"
}

# --- Installation du paquet .rpm --------------------------------------------

install_rpm() {
  case "$FAMILY" in
    redhat|suse) ;;
    *) die "le paquet .rpm est réservé à Fedora/RHEL et dérivés." ;;
  esac
  [ -n "$PM" ] || die "aucun gestionnaire de paquets rpm (dnf, yum ou zypper) n'est disponible."
  ensure_downloader
  need_root

  local file="lighthousecraft-${VERSION_NUM}-x86_64.rpm"
  local path="${TMP_DIR}/${file}"
  info "Téléchargement du paquet .rpm ${VERSION_NUM}..."
  download "${REPO_URL}/releases/download/${TAG}/${file}" "$path"
  info "Installation du paquet .rpm (mot de passe administrateur possible)..."
  if [ "$(id -u)" -eq 0 ]; then
    "$PM" install -y "$path"
  else
    $SUDO "$PM" install -y "$path"
  fi
  echo
  echo "LighthouseCraft ${VERSION_NUM} est installé. Lance-le depuis le menu des applications ou avec la commande : lighthousecraft"
}

# --- Installation de l'AppImage ---------------------------------------------

install_appimage() {
  ensure_downloader

  local file="lighthousecraft-${VERSION_NUM}-x86_64.AppImage"
  local target="${APP_DIR}/LighthouseCraft.AppImage"
  mkdir -p "$APP_DIR" "$BIN_DIR"

  info "Téléchargement de l'AppImage ${VERSION_NUM}..."
  download "${REPO_URL}/releases/download/${TAG}/${file}" "${TMP_DIR}/${file}"
  mv -f "${TMP_DIR}/${file}" "$target"
  chmod +x "$target"
  ln -sf "$target" "${BIN_DIR}/lighthousecraft"

  # Icône et raccourci dans le menu des applications.
  local icon_dir="${DATA_HOME}/icons/hicolor/256x256/apps"
  local icon="${icon_dir}/lighthousecraft.png"
  mkdir -p "$icon_dir" "${DATA_HOME}/applications"
  if download "https://raw.githubusercontent.com/${REPO}/main/web/public/logo.png" "$icon" 2>/dev/null; then
    :
  else
    rm -f "$icon"
    icon=""
  fi
  local exec_line
  exec_line="\"${target}\""
  {
    echo "[Desktop Entry]"
    echo "Type=Application"
    echo "Name=LighthouseCraft"
    echo "Comment=Gestionnaire de serveurs Minecraft"
    echo "Exec=${exec_line}"
    [ -n "$icon" ] && echo "Icon=${icon}"
    echo "Terminal=false"
    echo "Categories=Game;"
  } > "${DATA_HOME}/applications/lighthousecraft.desktop"

  echo
  echo "LighthouseCraft ${VERSION_NUM} (AppImage) est installé dans :"
  echo "  ${target}"
  echo "Lance-le depuis le menu des applications, ou avec : ${BIN_DIR}/lighthousecraft"
  echo "Si le lancement échoue à cause de FUSE : sudo apt install libfuse2 (Debian/Ubuntu) ou sudo dnf install fuse-libs (Fedora)."
}

# --- Installation depuis le code source -------------------------------------

install_source() {
  command -v git >/dev/null 2>&1 || die "git est nécessaire pour installer depuis le code source."
  command -v node >/dev/null 2>&1 || die "Node.js 22 ou plus récent est nécessaire pour installer depuis le code source."
  command -v npm >/dev/null 2>&1 || die "npm est nécessaire pour installer depuis le code source."

  local node_major
  node_major="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$node_major" -lt 22 ]; then
    die "Node.js 22 ou plus récent est requis (version trouvée : $(node -v))."
  fi

  SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
  local src=""
  if [ -f "${SCRIPT_DIR}/package.json" ] && [ -f "${SCRIPT_DIR}/server/package.json" ] && grep -q '"name": "lighthousecraft"' "${SCRIPT_DIR}/package.json"; then
    src="$SCRIPT_DIR"
    info "Utilisation du code source présent dans : ${src}"
  else
    src="$SRC_DIR"
    if [ -d "${src}/.git" ]; then
      info "Mise à jour du code source dans ${src}..."
      git -C "$src" pull --ff-only
    else
      info "Téléchargement du code source dans ${src}..."
      mkdir -p "$(dirname "$src")"
      git clone --depth 1 "${REPO_URL}.git" "$src"
    fi
  fi

  info "Installation des dépendances (npm ci)..."
  (cd "$src" && npm ci)
  info "Construction de l'application (npm run build)..."
  (cd "$src" && npm run build)

  mkdir -p "$BIN_DIR" "${APP_DIR}/data"
  {
    echo "#!/usr/bin/env bash"
    printf 'export MC_DATA_DIR="${MC_DATA_DIR:-%s}"\n' "${APP_DIR}/data"
    echo 'export MC_PORT="${MC_PORT:-8787}"'
    printf 'exec node %q "$@"\n' "${src}/server/dist/index.js"
  } > "${BIN_DIR}/lighthousecraft"
  chmod +x "${BIN_DIR}/lighthousecraft"

  echo
  echo "LighthouseCraft ${VERSION_NUM} (code source) est construit dans :"
  echo "  ${src}"
  echo "Lance l'application avec : ${BIN_DIR}/lighthousecraft"
  echo "Puis ouvre http://127.0.0.1:8787 dans ton navigateur."
  case ":${PATH}:" in
    *":${BIN_DIR}:"*) ;;
    *) echo "Note : ${BIN_DIR} n'est pas dans ton PATH. Ajoute-le ou lance la commande avec le chemin complet." ;;
  esac
}

case "$TYPE" in
  deb) install_deb ;;
  rpm) install_rpm ;;
  appimage) install_appimage ;;
  source) install_source ;;
esac

// Configuration de l'application de bureau (electron-builder).
// Le serveur et ses dépendances sont regroupés dans build/server.mjs par esbuild :
// beforeBuild renvoie false pour dire à electron-builder de ne pas gérer node_modules.
/** @type {import("electron-builder").Configuration} */
module.exports = {
  appId: "fr.harputoglu.atelier-minecraft",
  productName: "Atelier Minecraft",
  copyright: "Copyright © 2026 David HARPUTOGLU (aidé par IA)",
  artifactName: "atelier-minecraft-${version}-${arch}.${ext}",
  beforeBuild: async () => false,
  directories: {
    output: "../release",
    buildResources: "resources",
  },
  files: ["dist/**/*", "package.json"],
  extraResources: [
    { from: "build/server.mjs", to: "server.mjs" },
    { from: "resources/icon.png", to: "icon.png" },
    { from: "../web/dist", to: "web" },
    { from: "../LICENSE", to: "LICENSE" },
    { from: "../NOTICE", to: "NOTICE" },
  ],
  win: {
    icon: "resources/icon.png",
    target: [
      { target: "nsis", arch: ["x64"] },
      { target: "portable", arch: ["x64"] },
    ],
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    include: "installer.nsh",
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: "Atelier Minecraft",
    artifactName: "atelier-minecraft-${version}-setup-${arch}.${ext}",
  },
  portable: {
    artifactName: "atelier-minecraft-${version}-portable-${arch}.${ext}",
  },
  linux: {
    icon: "resources/icon.png",
    category: "Game",
    executableName: "atelier-minecraft",
    synopsis: "Gestionnaire de serveurs Minecraft",
    description:
      "Créez et gérez vos serveurs Minecraft (Vanilla, Paper, Purpur, Folia, Fabric, Quilt, Forge, NeoForge, proxys) depuis une interface en français.",
    maintainer: "David HARPUTOGLU <kasparof57@gmail.com>",
    target: [
      { target: "AppImage", arch: ["x64"] },
      { target: "deb", arch: ["x64"] },
      { target: "rpm", arch: ["x64"] },
      { target: "tar.gz", arch: ["x64"] },
    ],
  },
  appImage: { artifactName: "atelier-minecraft-${version}-x86_64.${ext}" },
  deb: { artifactName: "atelier-minecraft-${version}-amd64.${ext}" },
  rpm: { artifactName: "atelier-minecraft-${version}-x86_64.${ext}" },
};

/**
 * The server sends its messages in French. This module translates the known messages
 * into the language selected in the interface, based on their French text.
 */
import { t, type Vars } from "./i18n";
import type { MessageKey } from "./locales/fr";

const RULES: { pattern: string; key: MessageKey }[] = [
  { pattern: "Serveur introuvable.", key: "srv.serverNotFound" },
  { pattern: "Le nom du serveur est obligatoire.", key: "srv.nameRequired" },
  { pattern: "Ce type de serveur n'est pas disponible.", key: "srv.typeUnavailable" },
  { pattern: "Choisissez une version de Minecraft.", key: "srv.versionRequired" },
  { pattern: "Le port doit être un nombre entre 1 et 65535.", key: "srv.portRange" },
  { pattern: "Le port doit être entre 1 et 65535.", key: "srv.portRange2" },
  { pattern: "La mémoire doit être d'au moins 512 Mo.", key: "srv.memoryMin" },
  { pattern: "La mémoire doit être un nombre de Mo, au moins 512.", key: "srv.memoryMbMin" },
  { pattern: "Arrêtez le serveur avant de modifier ses paramètres.", key: "srv.stopForSettings" },
  { pattern: "Les arguments Java doivent tenir sur une ligne.", key: "srv.jvmOneLine" },
  { pattern: "Format des propriétés invalide.", key: "srv.propsFormat" },
  { pattern: "Nom de propriété invalide : « {key} ».", key: "srv.propKeyInvalid" },
  { pattern: "Valeur EULA invalide.", key: "srv.eulaInvalid" },
  { pattern: "Pseudo invalide : 3 à 16 caractères (lettres, chiffres, souligné).", key: "srv.playerName" },
  { pattern: "Impossible de joindre Mojang pour vérifier le compte. Réessayez plus tard.", key: "srv.mojangUnreachable" },
  { pattern: "Le compte Minecraft « {name} » est introuvable. Vérifiez le pseudo (compte premium).", key: "srv.mojangNotFound" },
  { pattern: "Mojang a refusé la recherche du compte ({status}). Réessayez plus tard.", key: "srv.mojangRefused" },
  { pattern: "Réponse de Mojang invalide. Réessayez plus tard.", key: "srv.mojangBadResponse" },
  { pattern: "Les proxys n'utilisent pas la liste blanche ni les opérateurs Minecraft.", key: "srv.proxyPlayers" },
  { pattern: "Arrêtez le serveur avant de modifier les joueurs autorisés.", key: "srv.stopForPlayers" },
  { pattern: "« {name} » est déjà dans la liste blanche.", key: "srv.whitelistExists" },
  { pattern: "« {name} » n'est pas dans la liste blanche.", key: "srv.whitelistMissing" },
  { pattern: "Le niveau d'opérateur doit être compris entre 1 et 4.", key: "srv.opLevel" },
  { pattern: "« {name} » est déjà opérateur.", key: "srv.opExists" },
  { pattern: "« {name} » n'est pas opérateur.", key: "srv.opMissing" },
  { pattern: "Les fichiers de lancement de Forge sont introuvables.", key: "srv.forgeFiles" },
  { pattern: "Le fichier de lancement du serveur est absent. Recréez le serveur.", key: "srv.jarMissingStart" },
  { pattern: "Le serveur est déjà démarré.", key: "srv.alreadyStarted" },
  { pattern: "Type de serveur inconnu.", key: "srv.unknownType" },
  { pattern: "Le fichier du serveur est encore en téléchargement.", key: "srv.stillDownloading" },
  { pattern: "Vous devez accepter l'EULA de Minecraft avant de démarrer le serveur.", key: "srv.needEula" },
  { pattern: "Ce Java n'est plus disponible sur la machine.", key: "srv.javaGone" },
  { pattern: "Java {required} est nécessaire pour {sw} {version}.", key: "srv.javaNeededFor" },
  { pattern: "Java {required} est nécessaire, mais ce Java est plus ancien.", key: "srv.javaTooOld" },
  { pattern: "Démarrage annulé.", key: "srv.startCancelled" },
  { pattern: "Le serveur n'est pas démarré.", key: "srv.notStarted" },
  { pattern: "La commande est vide.", key: "srv.emptyCommand" },
  { pattern: "Java est trop ancien pour cette version de Minecraft. Installez le Java demandé.", key: "srv.cause.javaOld" },
  { pattern: "Pas assez de mémoire pour le serveur. Réduisez la mémoire demandée ou libérez de la RAM.", key: "srv.cause.memory" },
  { pattern: "Le port est déjà utilisé par un autre programme. Choisissez un autre port.", key: "srv.cause.port" },
  { pattern: "Un mod est incompatible avec ce serveur. Retirez-le du dossier mods.", key: "srv.cause.mod" },
  { pattern: "L'EULA n'est pas acceptée. Ouvrez le serveur et acceptez le contrat.", key: "srv.cause.eula" },
  { pattern: "Les arguments Java avancés ne sont pas valides pour ce Java.", key: "srv.cause.jvm" },
  { pattern: "Le dossier du serveur n'est pas accessible en écriture.", key: "srv.cause.permission" },
  { pattern: "Le fichier du serveur est absent. Créez un nouveau serveur.", key: "srv.cause.jar" },
  { pattern: "Le serveur s'est arrêté sur une erreur. Regardez les dernières lignes de la console.", key: "srv.cause.error" },
  { pattern: "L'installation du serveur a échoué. Regardez la console pour voir pourquoi.", key: "srv.cause.install" },
  { pattern: "Java n'a pas pu démarrer. Vérifiez le chemin de Java.", key: "srv.cause.javaStart" },
  { pattern: "Arrêt inattendu du serveur.", key: "srv.cause.unexpected" },
  { pattern: "Le port {port} est déjà utilisé.", key: "srv.portUsed" },
  { pattern: "Le port {port} est réservé par le système.", key: "srv.portReserved" },
  { pattern: "Le port {port} est libre.", key: "srv.portFree" },
  { pattern: "Le port UDP {port} est déjà utilisé.", key: "srv.portUdpUsed" },
  { pattern: "Le port UDP {port} est réservé par le système.", key: "srv.portUdpReserved" },
  { pattern: "Le port UDP {port} est libre.", key: "srv.portUdpFree" },
  { pattern: "La liste officielle de Bedrock est indisponible.", key: "srv.bedrockList" },
  { pattern: "Bedrock Dedicated Server est disponible seulement sur Windows et Linux.", key: "srv.bedrockOs" },
  { pattern: "La version {version} de Bedrock n'est plus proposée au téléchargement officiel.", key: "srv.bedrockVersion" },
  { pattern: "Le fichier de lancement de Bedrock est absent après extraction.", key: "srv.bedrockExtract" },
  { pattern: "Le fichier de lancement de Bedrock est absent. Recréez le serveur.", key: "srv.bedrockMissing" },
  { pattern: "Bedrock n'utilise pas la liste blanche ni les opérateurs de Java. Gérez-les dans le jeu ou dans allowlist.json et permissions.json.", key: "srv.bedrockPlayers" },
  { pattern: "Il manque le paquet Visual C++ Redistributable pour lancer Bedrock Dedicated Server.", key: "srv.cause.vcruntime" },
  { pattern: "Bedrock Dedicated Server n'a pas pu démarrer. Vérifiez le paquet Visual C++ Redistributable (Windows) et les droits du dossier.", key: "srv.cause.bedrockStart" },
  { pattern: "Téléchargement refusé ({status}).", key: "srv.downloadRefused" },
  { pattern: "Le fichier téléchargé est incomplet ou corrompu. Réessayez.", key: "srv.downloadCorrupt" },
  { pattern: "Téléchargement impossible.", key: "srv.downloadFailed" },
  { pattern: "Source officielle indisponible ({status}).", key: "srv.sourceUnavailable" },
  { pattern: "Version {version} introuvable dans la liste officielle.", key: "srv.versionNotFound" },
  { pattern: "La version {version} n'a pas de fichier serveur officiel.", key: "srv.versionNoServer" },
  { pattern: "Modrinth est indisponible ({status}).", key: "srv.modrinthDown" },
  { pattern: "Ce type de serveur n'utilise pas de plugins.", key: "srv.noPlugins" },
  { pattern: "Projet de plugin invalide.", key: "srv.badPluginProject" },
  { pattern: "Aucune version de ce plugin ne convient à ce serveur.", key: "srv.noPluginVersion" },
  { pattern: "Fichier du plugin introuvable.", key: "srv.pluginFileMissing" },
  { pattern: "Le fichier du plugin n'est pas un fichier .jar.", key: "srv.pluginNotJar" },
  { pattern: "Téléchargement du plugin impossible ({status}).", key: "srv.pluginDownloadFailed" },
  { pattern: "Téléchargement de Java impossible ({status}). Vérifiez votre connexion.", key: "srv.javaDownloadFailed" },
  { pattern: "Extraction de Java impossible : {detail}", key: "srv.javaExtractFailed" },
  { pattern: "Java portable téléchargé mais introuvable après extraction.", key: "srv.javaPortableMissing" },
  { pattern: "Java portable installé mais ne démarre pas.", key: "srv.javaPortableNoStart" },
  { pattern: "Si Fedora ne propose pas cette version, utilisez l'installation automatique du Java portable.", key: "srv.fedoraNote" },
  { pattern: "Les réglages ne sont pas disponibles dans cette version.", key: "srv.configNoDesktop" },
  { pattern: "Langue invalide.", key: "srv.configLang" },
  { pattern: "Le port de l'interface doit être un nombre entre 1024 et 65535.", key: "srv.configIfacePort" },
  { pattern: "Le port des serveurs doit être un nombre entre 1 et 65535.", key: "srv.configServerPort" },
  { pattern: "Le dossier des serveurs doit être un chemin absolu.", key: "srv.configDataDir" },
  { pattern: "Nom de navigateur invalide. Exemple : popo.com", key: "srv.configBrowserName" },
];

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COMPILED = RULES.map((rule) => {
  const names: string[] = [];
  const body = escapeRegExp(rule.pattern).replace(/\{(\w+)\}/g, (_match, name: string) => {
    names.push(name);
    return "(.+?)";
  });
  return { regex: new RegExp(`^${body}$`), names, key: rule.key };
});

export function localizeServerMessage(message: string): string {
  for (const rule of COMPILED) {
    const match = rule.regex.exec(message);
    if (!match) continue;
    const vars: Vars = {};
    rule.names.forEach((name, index) => {
      vars[name] = match[index + 1];
    });
    return t(rule.key, vars);
  }
  return message;
}

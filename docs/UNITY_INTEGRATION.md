# Faire fonctionner un jeu Unity avec Mirador

À lire en entier avant de toucher au jeu. Complète `GAME_INTEGRATION.md` (protocole général, exemples Unreal) avec ce qui est propre à Unity.
Mirador est le launcher : il installe le jeu, le met à jour, puis le lance avec l'identité du compte. API : `https://launcher.badyssblilita.fr`.

## 1. Ce que Mirador fait du jeu

1. Télécharge le build depuis les releases GitHub (dépôt public) et le garde dans `<dossier des jeux>\<slug>\` (ex. `C:\Users\<nom>\AppData\Local\fr.badyssblilita.launcher\games\mon-jeu`).
2. Au clic sur **Jouer**, demande un **ticket** signé au serveur, puis lance l'exécutable (chemin relatif déclaré dans l'administration) avec ces arguments :

   ```
   MonJeu.exe -AccountID=<uuid> -AccountName=<pseudo> -Ticket=<jeton>
   ```

   (le répertoire de travail est celui de l'exécutable ; d'autres arguments peuvent s'ajouter, l'admin et le joueur en définissent : **ignorer ce qu'on ne connaît pas**).
3. Suit le processus lancé : temps de jeu, bouton **Arrêter** (tue le processus et ses enfants). Quand le processus se termine, la session est finie.

Conséquences pour le jeu :
- **Un seul processus, qui reste vivant tant que le joueur joue.** Pas de lanceur intermédiaire qui se ferme tout de suite, pas de « redémarrage de soi-même » dans un autre processus (Mirador croirait que le jeu est terminé).
- **Écrire uniquement dans `Application.persistentDataPath`** (sauvegardes, réglages, journaux). Jamais dans le dossier d'installation : Mirador vérifie et remplace ses fichiers, et la désinstallation le supprime en entier.

## 2. Lire l'identité du compte

Les arguments Mirador ont la forme `-Clé=Valeur` (Unity, lui, utilise `-clé valeur` pour ses propres options : ne pas confondre).

```csharp
static string Arg(string key) {
    foreach (var a in Environment.GetCommandLineArgs())
        if (a.StartsWith("-" + key + "=", StringComparison.Ordinal)) return a.Substring(key.Length + 2);
    return null;
}
// AccountID = Arg("AccountID"); AccountName = Arg("AccountName"); Ticket = Arg("Ticket");
```

- **`AccountID` est l'identité stable** (UUID) : clé des sauvegardes, des propriétés, des scores. **`AccountName` est le pseudo**, pour l'affichage seulement (un admin peut le changer).
- **Sans launcher** (éditeur Unity, tests) : aucun de ces arguments n'existe. Prévoir un mode développement explicite (ex. `#if UNITY_EDITOR` avec un compte factice, ou des champs dans l'inspecteur). Le build livré aux joueurs ne doit **jamais** accepter un compte factice.

## 3. Vérifier le ticket (obligatoire dès qu'il y a du multijoueur ou de la progression en ligne)

Les arguments de ligne de commande sont modifiables par n'importe qui : **ne jamais faire confiance à `-AccountID` seul.** Le `-Ticket` est un JWT signé **Ed25519 (EdDSA)** :

| Élément | Valeur |
|---|---|
| En-tête | `{"alg":"EdDSA","kid":"…","typ":"JWT"}` : refuser tout autre `alg` |
| `iss` | `https://launcher.badyssblilita.fr` |
| `aud` | `game:<slug>` (le slug du jeu dans l'administration) : un ticket d'un autre jeu est refusé |
| `sub` | l'`AccountID` |
| `name` | le pseudo |
| `tt` | `ticket` |
| `exp` | expiration (secondes Unix UTC) : **5 minutes après le lancement** pour l'instant |

**Clé publique** (PEM sur `GET /api/public-key`, JWKS sur `/.well-known/jwks.json`). Valeur actuelle, 32 octets bruts en base64 :
`bGsGtgZOpY6bkW3RXn+YORHkuo4w4YPIu7mRqRpaiKs=` (c'est la fin de l'enveloppe SPKI du PEM : `MCowBQYDK2VwAyEA` + ces 32 octets).
La mettre dans un **réglage modifiable** (ScriptableObject ou fichier de config), pas en dur, ainsi que l'issuer et le slug.

**Unity n'a pas Ed25519 intégré** (`System.Security.Cryptography` ne l'a pas). Utiliser la bibliothèque **BouncyCastle** (paquet NuGet `BouncyCastle.Cryptography`, DLL à copier dans `Assets/Plugins/`, compatible .NET Standard 2.1) ou libsodium. **Ne pas écrire sa propre cryptographie.**

```csharp
using Org.BouncyCastle.Math.EC.Rfc8032;

[Serializable] class Header { public string alg; }
[Serializable] class Claims { public string iss, aud, sub, name, tt; public long exp; }

static byte[] B64Url(string s) {
    s = s.Replace('-', '+').Replace('_', '/');
    switch (s.Length % 4) { case 2: s += "=="; break; case 3: s += "="; break; }
    return Convert.FromBase64String(s);
}

public static bool VerifyTicket(string jwt, byte[] publicKey32, string issuer, string slug, out Claims c) {
    c = null;
    var p = jwt?.Split('.');
    if (p == null || p.Length != 3) return false;
    if (JsonUtility.FromJson<Header>(Encoding.UTF8.GetString(B64Url(p[0]))).alg != "EdDSA") return false;
    var sig = B64Url(p[2]);
    if (sig.Length != 64) return false;
    var msg = Encoding.ASCII.GetBytes(p[0] + "." + p[1]);
    if (!Ed25519.Verify(sig, 0, publicKey32, 0, msg, 0, msg.Length)) return false;
    c = JsonUtility.FromJson<Claims>(Encoding.UTF8.GetString(B64Url(p[1])));
    long now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
    return c.iss == issuer && c.aud == "game:" + slug && c.tt == "ticket" && c.exp + 30 > now; // 30 s de tolérance d'horloge
}
```

**Quand vérifier** (le ticket expire vite, c'est voulu) :
- **Hôte ou serveur dédié : à la connexion de chaque client.** Le client envoie son ticket dans la charge utile de connexion (Netcode for GameObjects : *connection approval* ; Mirror : authenticator ; Photon/Fusion/Relay : authentification personnalisée selon la pile choisie), l'hôte le vérifie, prend `sub` comme identité du joueur et **refuse la connexion** sinon (message court).
- Un menu principal où le joueur attend avant de rejoindre peut dépasser la durée du ticket : prévoir un message clair (« Relance le jeu depuis Mirador ») ; la durée est réglable côté serveur (`TICKET_TTL_SECONDS`) et ne doit jamais être codée en dur dans le jeu.
- **Ne jamais journaliser, afficher ni sauvegarder le ticket.** Le garder en mémoire le temps de la connexion.

## 4. Préparer le build

- Cible **Windows x86-64**, build de **dossier** (pas d'archive, pas d'installeur). L'exécutable (ex. `MonJeu.exe`) est à la racine du dossier avec `MonJeu_Data/` (Mono) ou `GameAssembly.dll` + `UnityPlayer.dll` (IL2CPP).
- **Exclure du build publié** : `*_BurstDebugInformation_DoNotShip/`, `*_BackUpThisFolder_ButDontShipItWithYourGame/`, `*.pdb`. (À passer à l'outil avec `--exclude`.)
- La taille compte : seuls les fichiers modifiés sont retéléchargés à la mise à jour ; éviter de régénérer inutilement de gros fichiers identiques (ressources compressées dans un seul gros bundle changent entièrement à chaque build).
- Le premier lancement ne doit pas demander de droits administrateur ni d'installation de prérequis.

## 5. Déclarer le jeu (une fois, par l'administrateur)

Dans Mirador → **Administration → Ajouter un jeu** : nom, genre, moteur (Unity), description, couleurs de la jaquette, **dépôt GitHub public des releases** (`proprietaire/depot`, builds seulement), **exécutable** (chemin relatif, ex. `MonJeu.exe`), **arguments** (`-AccountID={accountId} -AccountName={pseudo} -Ticket={ticket}`), statut, mode (solo / coop / local) et joueurs maximum, accès (tous, membres choisis, moi seul). Le **slug** (identifiant du jeu, ex. `mon-jeu`) sert d'audience aux tickets (`game:mon-jeu`).

## 6. Publier une version

Une version = une release GitHub du dépôt du jeu. Le **tag** donne la version et le **canal** :

| Tag | Canal | Qui le voit |
|---|---|---|
| `v1.2.0` | Stable | tous les membres |
| `v1.3.0-b2` (ou release marquée « pre-release ») | Bêta | testeurs et admins |
| `v1.3.0-d7` | Dev | testeurs et admins |

```powershell
node tools/make-release.mjs --dir "<dossier du build>" --game <slug> --version 1.2.0 --repo <proprietaire/depot> `
  --out "release-out\<slug>-1.2.0" --exclude "\.pdb$" --exclude "_BurstDebugInformation_DoNotShip" --exclude "_BackUpThisFolder_ButDontShipItWithYourGame"
& "C:\Program Files\GitHub CLI\gh.exe" release create v1.2.0 release-out\<slug>-1.2.0\* --repo <proprietaire/depot> --title "<Jeu> 1.2.0" --notes-file notes.md
```

- La release doit contenir `manifest.json` et les archives `<slug>-1.2.0.partNNN` (moins de 2 Go chacune ; l'outil les découpe). Sans `manifest.json`, la release est ignorée.
- Notes de version : français, pour les joueurs, titres `##`, listes `- `, 3 à 8 lignes. La dernière ligne `<!-- source-commit: <hash> -->` est invisible dans le launcher (repère pour le prochain diff).
- La version suivante doit être **supérieure** à la précédente. Ne jamais supprimer ni réécrire une release publiée : en publier une nouvelle.
- Le serveur lit GitHub avec un cache de 5 minutes : les joueurs voient « Mettre à jour » sous 5 minutes.
- Raccourci sur ce dépôt : le skill `publier-version` (écrit pour Taf, mêmes commandes avec un autre slug) collecte les commits, rédige les notes et publie après validation.

## 7. Tester sans publier

1. Déclarer le jeu dans l'administration (jeu visible par ton compte).
2. Obtenir un vrai ticket : `POST /api/auth/login` `{"login":"…","password":"…"}` → `accessToken`, puis `POST /api/games/<slug>/ticket` avec `Authorization: Bearer <accessToken>` → `{ticket, args}`.
3. Lancer le build à la main : `MonJeu.exe -AccountID=<uuid> -AccountName=<pseudo> -Ticket=<jeton>` dans les 5 minutes.
4. Tests à faire : ticket valide accepté ; ticket modifié d'un caractère refusé ; ticket expiré refusé ; ticket d'un autre jeu (`aud` différent) refusé ; lancement sans arguments = mode développement seulement dans l'éditeur ; fermeture propre (le processus se termine quand on quitte).

## 8. Ce qui viendra (ne pas bloquer, rester extensible)

Amis et présence, salons (code de salon, prêt, lancement groupé), notifications, succès, sauvegardes cloud. Les salons passeront probablement des arguments supplémentaires au lancement : **ignorer silencieusement les arguments inconnus** et garder l'analyse des arguments à un seul endroit.

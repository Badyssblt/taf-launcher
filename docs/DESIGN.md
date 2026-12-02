# Design de Mirador

Mirador est le nom de l'application (le produit Windows s'appelle encore « Launcher » dans l'installeur, pour ne pas casser les mises à jour automatiques).
Direction artistique fournie par le canevas de design de l'utilisateur (« Launcher de jeux », écrans Bibliothèque, Page d'un jeu, Admin, Ajouter un jeu, Fondations, logo, icône) : **la reproduire à l'identique**.
Sobre et lisible, deux thèmes, un seul accent. **Pas de dégradés décoratifs, de glassmorphism, de lueurs ni d'ombres décoratives.**

## Tokens (`launcher/src/styles.css`)

Mêmes noms dans les deux thèmes (`html[data-theme]`), seules les valeurs changent. Mapping Tailwind : `bg-surface`, `text-fg-2`, `border-line`…

| Token | Sombre | Clair |
|---|---|---|
| `--bg` | `#0E0F11` | `#F3F3F0` |
| `--surface` | `#16181B` | `#FFFFFF` |
| `--surface-2` | `#1E2125` | `#EBEBE7` |
| `--hover` | `#212428` | `#E6E6E1` |
| `--border` / `--border-strong` | `#2A2E33` / `#3A3F45` | `#DCDCD7` / `#C4C4BE` |
| `--text` / `--text-2` / `--text-3` | `#ECEDEE` / `#A6ABB2` / `#868C94` | `#16181B` / `#4A4F55` / `#5F646B` |
| `--accent` / `--accent-ink` | `#C8F05A` / `#141A00` | idem |
| `--accent-text` / `--focus` | `#C8F05A` | `#456000` |
| `--banner` / `--banner-border` | `#1D2316` / `#3B4A1F` | `#F3F8E4` / `#D3E3A8` |
| `--danger` | `#FF8A80` | `#B42318` |

Statuts (toujours avec un libellé, jamais la couleur seule) : Publié `#5B9BFF`, Bêta `#F0A04B`, En dev `#8CC63F`, Prototype `#8A9099`.
Présence : en jeu `#5B9BFF`, en ligne `#3FB950`, absent `#F0A04B`, hors ligne `#6B7078`.

## Typographie (polices embarquées, hors ligne)

- Titres et noms de jeux : **Schibsted Grotesk** (`font-display`), 500–700, interlettrage `-0.01em` à `-0.02em`. Page de jeu 56 px, titre de page 24–32 px, carte 16 px.
- Texte : **Atkinson Hyperlegible Next**, 14 px.
- Versions, codes, compteurs : **Martian Mono** (`mono`), 11–13 px.

## Composants et règles

- Boutons : 40 px (36 petit, 52 pour **Jouer**), rayon 10 px (8 petit, 12 grand). Un seul bouton plein vert par écran ; secondaires avec bordure.
- Cibles tactiles 36 à 52 px, jamais moins. Anneau de focus de 2 px (`--focus`) sur tout élément interactif.
- Rayons 8 / 10 / 12 px ; panneaux 14 px ; espacements sur une grille de 4.
- Séparation par les tons et par des filets d'1 px, jamais par des ombres (une ombre n'existe que pour le tiroir latéral).
- Icônes : Lucide, trait de 1,75 ; icône d'application = M à 62 % de la pastille, favicon = M à 72 %.
- Transitions de 120 à 160 ms, coupées avec « réduire les animations ».
- Jaquette générée : deux couleurs par jeu (`coverBg`, `coverFg`), disque, lignes d'horizon et code de 3 lettres en Martian Mono. Une image de bannière la remplace.

## Écrans

- **Bibliothèque** : barre latérale (marque, Bibliothèque, Builds, Téléchargements, Administration pour les admins, carte de téléchargement, thème, profil) ; en-tête (titre et compteurs, recherche `Ctrl K`, Ajouter un jeu) ; filtres Tous / Multijoueur / Publiés / Bêta / En dev / Prototypes avec compteurs et tri ; grille de cartes ; panneau de détails (jaquette, favori, dossier, canal Stable/Bêta/Dev, bannière de mise à jour, **Jouer**, Fiche du jeu, temps de jeu, notes de version).
- **Page d'un jeu** (sans barre latérale) : en-tête avec retour et fil d'Ariane, bandeau, titre, **Jouer** + canal, onglets Aperçu / Notes de version / Builds / Paramètres, fiche d'informations.
- **Administration** (sans barre latérale) : Jeux, Membres et rôles (Ami / Testeur / Admin) ; formulaire Ajouter / Modifier un jeu avec aperçu de la carte.

## Fonctions du design pas encore livrées

Amis et présence, Salons, Statistiques, notifications, activité, succès, captures, sauvegardes cloud, invitations et demandes d'accès, publication d'un build depuis le launcher.
**Ne jamais afficher une section avec de fausses données** : elle apparaît quand sa fonction existe.

## Textes

Français, courts, verbes simples, casse de phrase, même mot pour la même action (« Installer » → « Installation en cours »).
Les erreurs disent ce qui s'est passé et comment corriger, sans s'excuser.

# Retours de sortie : « bredouille » et note de zone

Un visiteur peut, depuis la fiche d'un lieu (toucher la carte), signaler **🚫 Bredouille** (« je suis venu ici, je n'ai rien trouvé ») ou **noter la zone de 0 à 3 étoiles** (0 = aucun champignon / lieu décevant, 1 = peu, 2 = bon lieu, 3 = excellent). La liste, l'export et la suppression sont dans « Mes coins › Mes retours de sortie ».

**Notation en étoiles « live »** : possible seulement le jour même (en mode « moment », la carte doit afficher aujourd'hui) et si les prévisions météo chargées ont moins de 2 jours (`meteo.fc_run`, à défaut dernier jour mesuré). Sinon les boutons d'étoiles sont remplacés par une explication. La bredouille n'a pas cette limite.

**Règle absolue** : un retour n'a **aucun effet** sur le score affiché (décision du 21.11.2026 : les points ne servent qu'à la calibration globale, `tools/calibration/`). Il n'est **jamais** stocké dans `state.coins` (ce ne sont pas des présences). Aucune mention d'iNaturalist.

## Stockage local
`localStorage["champi-retours"]` = tableau JSON. Inclus dans « 💾 Sauvegarder / ↺ Restaurer » (clé `retours`, fichier `v:3`) et dans la copie privée en ligne (`retours`). Export direct : JSON ou CSV (mêmes champs).

## Format d'une entrée
| champ | sens |
|---|---|
| `id` | identifiant local (`r…`), jamais envoyé |
| `t` | `"bredouille"` ou `"note"` |
| `stars` | 0 à 3, seulement pour `note` |
| `sp` | id de l'espèce affichée, `null` en mode « toutes espèces » |
| `lat`, `lng` | 5 décimales (exact en local) |
| `date` | jour `AAAA-MM-JJ` de l'enregistrement (la météo du jour compte) |
| `zone` | id de la zone de forêt (`G.zone`), si disponible ; **absent à l'envoi quand la position est floutée (500 m)**, car il désignerait la forêt exacte ; `reg` = id de la région (`ZID`) |
| `mode` | `"lieu"` (aptitude) ou `"moment"` (avec météo) |
| `pct` | aptitude du lieu en % (zone si vue « zone ») ; `cls` = classe statique de la cellule (0-4) |
| `aff` | classe affichée sur la carte à ce moment ; `now` = idem si mode `moment` |
| `pts` | mode « toutes espèces » : nombre de points affiché |
| `ver` | dernière date des données météo chargées |

Pas de durée de recherche pour l'instant (champ optionnel `duree_min` réservé).

## Envoi chiffré (même chemin que les coins)
Même consentement, même `seEncrypt` et même `POST /submit` (enveloppe `v:1`, Worker inchangé). Contenu chiffré : `{v:2, coins:[…], retours:[…]}` (l'un ou l'autre peut manquer ; l'ancien format `{coins}` reste lisible). Dans `retours` : tous les champs ci-dessus **sauf `id`**, plus `prec` (`"500m"` ou `"exact"`) ; position floutée au carré de 500 m comme les coins, **jour exact conservé**. Chaque retour n'est envoyé qu'une fois (suivi par `id` dans `champi-share-enc`). `partage/decrypt.mjs` lit déjà `o.coins` ; pour la calibration, lire aussi `o.retours`.

## Test
`node tools/tests/retours.test.js [région]`

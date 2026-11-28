# P22 — préparation après validation du propriétaire

**Reprise du28novembre2026 : DNS confirmé vers le VPS, préparation de production en cours.** L’utilisateur a ajouté l’adresse attendue ; la racine et `www` répondent désormais `54.37.159.97`. Configuration privée, sept fichiers de secrets, accès SSH dédié et environnement GitHub production protégé sont préparés. Le contrôleur et les overlays production partagés sont implémentés avec conservation des images reçues ;246 tests de scripts et neuf contrôles ciblés passent. Le candidat Caddy préserve les routes, leur ordre et les loggers existants en adaptation réelle. L’intégration isolée est en cours, aucune application de production encore déployée ni aucun reload du frontal. [Preuve de préparation](P22-production-preparation.json), [procédure production](../runbooks/shared-ingress-production.md). Les paragraphes du27novembre ci-dessous conservent l’état initial, avant cette reprise.

État au **27 novembre 2026** : **cible identifiée et observée en lecture seule, accès DNS OVH requis ; production non déployée**. La [validation déclarée](OWNER-01.md) lève l’attente du propriétaire sur FINAL-01. Après « tu peux deployer », la reprise retrouve le domaine et le VPS déjà fournis dans P21 : `chatgpt-courses.com` sur le VPS OVH existant. Le [constat ultérieur](P22-target-observed.md) corrige le précédent diagnostic de cible inconnue, conserve les sondes DNS/HTTP/SSH et prépare le changement DNS sans l’appliquer. La connexion au gestionnaire OVH ouvert dans Brave est demandée à l’utilisateur.

## Candidat préparé

Le [manifeste canonique conservé](P22-release-manifest.json) est la copie exacte de celui publié et reçu en staging : **399 octets**, LF final inclus, SHA-256 `fa3eafe15194461b64f99e87bd7227836a70bac2848638d13793a6f75657525d`. Aucun rebuild, retag ou nouvelle publication.

| Élément | Valeur reçue en recette |
| --- | --- |
| Source | `5bd59c64aa18b60da6e1060bc0131864f809be11` |
| Web | `ghcr.io/fonkoukevin/chatgpt_courses/web@sha256:23e1ba89e4319acef5f613978cb8e2881fd17062dfed431c8c7dabb79384f406` |
| API | `ghcr.io/fonkoukevin/chatgpt_courses/api@sha256:4a653b721764569fcab1b75031a73a254c40ab5675b7de76c4dfea175b5b87b6` |
| Schéma compatible | 21 uniquement |
| Origine et cible production | `https://chatgpt-courses.com`, VPS `vps-a567141b.vps.ovh.net` déjà fourni ; SSH vérifié, domaine pas encore dirigé vers le VPS |
| Base et migrations production | État non observé ; V001–V021 seulement si une base réellement vide est constatée |
| Offre achetable | Aucune ; commerce et LIVE fermés |

La [livraison](FINAL-01-staging-delivery.md), la [publication CMS](FINAL-01-cms-publication.md) et la [recette publique](FINAL-01-staging-qa.md) demeurent des observations de staging. Elles ne prouvent ni migration, ni restauration, ni fonctionnement en production.

## Entrées concrètes et contraintes

Le [dossier d’entrées initial](P22-production-inputs.json) reste **NOT_EXECUTABLE** et inchangé : champs alors inconnus `null`, références de secrets sans valeurs, projet proposé `courses-production`, images exactes et approbation de recette référencée. Ce n’est pas un `deployment.env`. Les [faits de cible retrouvés et observés](P22-target-observed.json) complètent maintenant ce dossier ; les quatre fichiers de secrets, les volumes, la base et les réseaux de production restent à préparer séparément.

L’[inventaire GitHub en lecture seule](P22-target-inventory.json), effectué à proximité de **20:56 UTC**, trouve uniquement l’environnement `staging`, aucun environnement ni déploiement `production`, aucune variable/secrète au niveau dépôt. Aucun secret n’a été lu. L’ancien constat sur une racine attendue du VPS est historique et n’a pas été rafraîchi : aucune absence générale d’infrastructure n’est déduite. `courses.example.invalid` reste un exemple.

Les contraintes du code actuel orientent la préparation :

- L’ingress partagé et les overlays Mailpit/S3/Stripe TEST sont réservés à staging. Le chemin production existant utilise un frontal dédié. Sur le VPS fourni, il faut préparer et vérifier le raccordement au frontal partagé, en préservant les applications voisines ; renommer l’overlay staging ne suffit pas. Le bundle courant est extrait du commit des images : une adaptation de contrôleur doit être explicitement épinglée et vérifiée sans falsifier le manifeste ou les labels OCI.
- Le Compose de production désactive stockage, email/outbox, vidéo, commerce et paiement. Une application saine avec CMS vide affiche son état de préparation. Cela ne termine pas l’intégration des comptes/email, fichiers et contenus annoncés.
- Le contenu de production demandera un plan CMS propre, des langues et règles d’accès explicites et un éditeur autorisé. Les sources approuvées servent de départ ; base, comptes, sessions, acteurs, droits et adaptation FREE de staging ne sont pas copiés.
- Un stockage et un SMTP réels demandent leurs services et configuration propres. Un email d’essai exige un destinataire explicitement autorisé. Aucune prestation, vidéo ou notification non intégrée n’est annoncée.
- `StripeConfiguration` refuse actuellement Stripe activé en production. Des clés LIVE seules ne peuvent pas ouvrir la vente ; une future release compatible, les conditions réelles et le traitement des réserves d’accès restent nécessaires.

## Exécution suivante sur la cible établie

1. Observer DNS/HTTPS, accès, services voisins, capacité, répertoire et isolation ; établir les empreintes SSH et le retour compatible. Conserver l’état initial avant toute écriture.
2. Préparer configuration et secrets privés sur cette cible, puis contrôler avec `scripts/deployment/config.mjs validate` et `docker compose config --quiet` selon le [runbook](../runbooks/deploy.md). Préparer stockage/SMTP/CMS selon le périmètre réellement ouvert.
3. Créer l’environnement GitHub `production` avec branche protégée et entrées réelles, dont `APPROVED_STAGING_RELEASE_SHA256` égal au SHA ci-dessus. Ne pas dispatcher vers un environnement absent.
4. Lancer `operation=plan` du workflow [Manual image release](../../.github/workflows/deploy.yml) sur la branche par défaut. Son `release.mjs guard` contrôle les prérequis GitHub ; il ne sonde ni serveur, ni DNS, ni base. Il n’existe pas de CLI `release.mjs plan`. L’entrée `manifest` reçoit le JSON original, pas un chemin de fichier.
5. Constater la base vide avant toute dispense `first_install_empty_database=true`. Sinon, exclure les écrivains de cette cible et obtenir une sauvegarde récupérable, sa copie hors hôte et son reçu exact avant migration/déploiement. La sauvegarde de staging ne remplace pas celle de production.
6. Promouvoir les mêmes digests, observer HTTPS, redirections et routes, session/CSRF, parcours autorisé, stockage et refus privés, contenu/langues/SEO ; conserver les résultats et examiner réellement le rendu. Un contrôle healthy seul ne termine pas P22.
7. Mettre en place l’exploitation [P23 préparée](FINAL-01-operations.md) : cadence/conservation de sauvegarde, restauration, observateur extérieur et canal d’alerte autorisé. Distinguer installation d’une planification et première exécution réellement constatée.

## Vérifications et limites de ce lot

Copie exacte du manifeste et liens/empreintes des entrées vérifiés localement ; 30 sources et lecteur conservés. La déclaration du propriétaire est séparée des preuves historiques. Les contrôles documentaires détaillés sont consignés dans [P22-preparation-checks.json](P22-preparation-checks.json).

Lors de la préparation initiale, aucun accès SSH/DNS/VPS, configuration/secrets de production, workflow de plan/déploiement, migration, import CMS, email, achat ou remboursement n’avait été effectué. La reprise ultérieure a maintenant observé DNS/HTTP et SSH en lecture seule ; elle n’a réalisé aucune mutation. Aucun smoke ni rendu de production n’est observé. Les réserves P12/P15/ACCESS-01 et le timeout historique P19 restent ouverts. Le prochain accès nécessaire est la **connexion à la zone DNS OVH**, avant son inventaire et les changements web préparés. Le raccordement production et ses intégrations restent à réaliser.

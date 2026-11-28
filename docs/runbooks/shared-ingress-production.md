# Production avec frontal partagé et S3 isolé

État au **28 novembre 2026 : production publiée et observée**, maintenance retirée. [FR](https://chatgpt-courses.com/fr), [EN](https://chatgpt-courses.com/en), [rapport P22](../evidence/P22.md), [preuves](../evidence/P22-production-checks.json). Le workflow46181369861 a promu les images exactes de recette avec le bundle530a8dc6, sans rebuild. Quatre services sont sains et33 conteneurs préexistants sont conservés. Aucun achat LIVE ni envoi SMTP ; les étapes ci-dessous documentent la procédure et ne doivent pas être rejouées comme une installation neuve sur cette cible désormais peuplée.

## État de départ conservé et limites

Au début du lot, racine et www pointent vers le VPS ; staging reste raccordé. Les33 conteneurs préexistants sont conservés. Le setup a créé la racine de production et7 fichiers secrets, préservé les anciennes clés SSH et vérifié une clé dédiée. L’environnement GitHub `production`, créé le28 novembre à18:40:20UTC, a une restriction de branche,13 variables et2 secrets SSH. Aucun service de production démarré ni Caddy modifié par ce setup. Le premier essai, arrêté avant SSH par l’alias Python Windows indisponible, est conservé ; la reprise explicite a utilisé la clé déjà générée après compilation du programme par SSH en lecture seule. Ne pas rejouer ce setup.

Les246 tests scripts et9 vérifications ciblées passent localement, puis les deux CI push réelles sont réussies. L’[intégration Docker isolée finale](../evidence/P22-production-integration.json) observe21 contrôles avec les mêmes images : PG/S3, session/CSRF, HTTPS, fichiers et CORS ; les échecs et nettoyages sont conservés. Les vérifications de production sont désormais distinctement établies dans [P22](../evidence/P22.md), incluant réception publique, CMS, fichiers, navigateur, SEO et restauration hors hôte. Aucun essai humain ou email réel n’est déduit de ces contrôles.

Les chemins réels, utilisateurs SSH, clés, identifiants et inventaires détaillés restent dans le dossier opérateur privé. Dans les commandes ci-dessous, remplacer `<PRODUCTION_ROOT>`, `<CONTROLLER_ROOT>`, `<INGRESS_CADDYFILE>`, `<INGRESS_OWNER_COMPOSE>`, `<CADDY_CONTAINER>`, `<PRIVATE_WORK>` et `<BUNDLE_COMMIT>` par leurs valeurs vérifiées dans ce dossier ; ne pas recopier ces chemins dans une preuve publique. Les chevrons sont des paramètres de documentation, jamais des arguments à lancer tels quels.

## 1. Épingler images et contrôleur

Promouvoir les octets du [manifeste de recette](../evidence/P22-release-manifest.json),399 octets avec LF final, SHA256 `fa3eafe15194461b64f99e87bd7227836a70bac2848638d13793a6f75657525d`. Source des images : `5bd59c64aa18b60da6e1060bc0131864f809be11` ; compatibilité Flyway21 uniquement. Images exactes :

- Web : `ghcr.io/fonkoukevin/chatgpt_courses/web@sha256:23e1ba89e4319acef5f613978cb8e2881fd17062dfed431c8c7dabb79384f406`.
- API : `ghcr.io/fonkoukevin/chatgpt_courses/api@sha256:4a653b721764569fcab1b75031a73a254c40ab5675b7de76c4dfea175b5b87b6`.

Faire passer la CI push protégée sur le commit contenant les adaptations du contrôleur, puis relever son commit complet dans `deployment_bundle_commit`. Le contrôleur exige aussi le passage CI réussi du commit image, l’ascendance image→bundle→branche par défaut, et l’égalité de toutes les entrées de construction des images. Le relevé local initial compte684 fichiers et donne `8effb389cfb9be941e3c219599e8142dcb841df1495697c860f9570d5a47c1a6` ; le contrôleur refait ce contrôle sur les commits réels. Le fichier Next utilisateur non commis reste exclu de cette promotion.

Le bundle distinct comprend les overlays `compose.production-shared-ingress.yml` et `compose.production-storage.yml`, extraits du même commit épinglé. Ne pas publier, reconstruire ou réétiqueter les images pour cette adaptation. `sourceCommit` désigne toujours les images ; `deploymentBundleCommit`, `imageBuildInputsSha256` et les deux identifiants de CI assurent la traçabilité du contrôleur jusqu’à l’activation.

## 2. Vérifier cible, configuration et sauvegarde

Avant toute mutation, refaire l’inventaire réel :33 conteneurs voisins, identifiants et images, états de santé, labels Compose, volumes, réseaux et montages. Vérifier les emplacements attendus de production et l’absence de collision ; un nom libre ne prouve pas qu’aucune donnée existe. Relever explicitement le propriétaire Compose du Caddy partagé et son fichier réellement monté.

La configuration privée doit notamment contenir :

```dotenv
COMPOSE_PROJECT_NAME=courses-production
APP_ENV=production
PUBLIC_DOMAIN=chatgpt-courses.com
APP_PUBLIC_ORIGIN=https://chatgpt-courses.com
POSTGRES_DB=courses_production
INGRESS_MODE=shared
INGRESS_NETWORK=courses-production-ingress
PRODUCTION_STORAGE=seaweed-s3
STAGING_INTEGRATIONS=none
STAGING_PAYMENT_TEST=false
APP_DEFAULT_LOCALE=fr
APP_PUBLISHED_LOCALES=
SECRETS_DIR=<PRODUCTION_ROOT>/secrets
```

`WEB_IMAGE` et `API_IMAGE` sont les références exactes ci-dessus. Aucun identifiant S3/Stripe en clair dans ce fichier ; aucun `FILES_PUBLIC_ORIGIN` de staging. Garder les autres valeurs autorisées du modèle [deployment.env.example](../../infra/compose/deployment.env.example). Le Compose impose commerce, Stripe, notifications sortantes et vidéo désactivés ; aucun profil de test, seed ou compte démo de production. La liste de langues publiées reste vide jusqu’à publication et contrôle réels du contenu.

Les sept fichiers initiaux sont les trois mots de passe PostgreSQL distincts, outbox-key, production-s3-access-key, production-s3-secret-key et production-s3-auth.json. Répertoire0700 ; fichiers réguliers sans lien symbolique, lisibles dans les montages de service par UID10001. Les fichiers initiaux observés sont0644 à l’intérieur de ce répertoire privé ; configuration, reçus et clé de sauvegarde sont0600. Ne jamais afficher les valeurs. Le JSON S3 admet une seule identité de production, des clés identiques aux deux fichiers et les seules actions prévues par le validateur, sans accès anonyme.

Validation existante sur la cible préparée, avec le contrôleur épinglé :

```sh
node <CONTROLLER_ROOT>/scripts/deployment/config.mjs validate \
  --env-file <PRODUCTION_ROOT>/config/deployment.env \
  --environment production --project courses-production
```

Le drapeau `first_install_empty_database` exige une observation réelle de base vierge : ni historique Flyway ni table utilisateur. Le setup n’a pas effectué cette observation. Toute base déjà présente demande une sauvegarde de production actuelle, copie hors hôte vérifiée et restauration éprouvée avant migration ; les preuves de staging ne la remplacent pas. Pas de restauration automatique ni de retour à des images incompatibles avec le schéma.

## 3. Préparer puis raccorder le Caddy existant

Conserver avant modification les octets/hash, périphérique/inode, propriétaire et mode du Caddyfile, le JSON adapté et la configuration runtime. Conserver aussi le Compose propriétaire exact, son hash et le graphe complet des réseaux. Les copies et reçus vont dans un nouveau répertoire privé, sans écraser une tentative précédente. Capturer les routes et canaris de tous les sites voisins, pas seulement ceux de Courses.

Le planificateur existant prépare un candidat et compare les adaptations sans écrire le frontal :

```sh
node <CONTROLLER_ROOT>/scripts/deployment/production-ingress-plan.mjs plan \
  --current <INGRESS_CADDYFILE> --expected-sha256 <CURRENT_CADDY_SHA256> \
  --caddy-container <CADDY_CONTAINER> --domain chatgpt-courses.com \
  --storage-enabled true --output-directory <NEW_PRIVATE_WORK>
```

Il faut obtenir exactement les deux nouveaux hôtes racine/www, www redirigé vers la racine, sans changement des anciennes routes, de leur ordre, des paramètres des serveurs ni de leurs loggers. Les préfixes S3 exacts précèdent le repli web ; conserver intégralement URI, query et Host pour les signatures. Aucune suppression de préfixe par `handle_path`, aucun préfixe artificiel `/s3`. Les journaux filtrés et la suppression de Cookie/Authorization/CSRF avant S3 font partie du candidat validé.

Créer le seul réseau absent `courses-production-ingress` comme bridge interne ; s’il existe, vérifier son identité, ses propriétés et ses membres. Le Caddy existant, le web de production et S3 rejoignent ce réseau avec les alias `courses-production-web` et `courses-production-s3`. Garder tous les réseaux antérieurs du frontal. Persister cette association dans `<INGRESS_OWNER_COMPOSE>` sans remplacer sa configuration ni démarrer un second Caddy. Les services applicatifs ne publient aucun port hôte ; le stockage conserve également son réseau interne distinct.

L’opérateur coordonne l’application du candidat avec le démarrage puis le smoke du workflow : `release-apply` démarre les services, le workflow teste ensuite l’origine publique avant activation. Le planificateur ne réalise pas ce raccordement. Revalider le hash et l’inode juste avant l’écriture ; le Caddyfile monté comme fichier doit être modifié en conservant son inode, sans remplacement par rename. Vérifier de nouveau octets/inode et adaptation, puis recharger le Caddy existant sans le recréer. Tout changement de cible ou de configuration concurrent impose l’arrêt et un nouveau plan.

Après raccordement, vérifier la persistance Compose, l’ensemble des anciens réseaux/routes/loggers et les canaris des sites voisins. Une erreur n’autorise ni retrait d’une route étrangère ni redémarrage des autres applications. Le retour au snapshot du frontal exige la même vérification de cible et conserve lui aussi l’inode ; conserver tous les reçus d’échec.

## 4. Exécuter la release protégée et initialiser le stockage neuf

Le workflow manuel existant est [deploy.yml](../../.github/workflows/deploy.yml). Sur la branche par défaut protégée, commencer par `operation=plan`, `environment=production`, le manifeste exact et son SHA. Le plan ne vaut pas CI ni autorisation de migration. Après CI et inventaire/sauvegarde vérifiés, utiliser `operation=deploy`, les mêmes manifeste/SHA et `deployment_bundle_commit=<BUNDLE_COMMIT>`. Déclarer `first_install_empty_database=true` seulement après son observation ; pour une base existante, fournir les attestations et reçu de sauvegarde exigés. Ne pas sélectionner `publish`, `rollback` ni le nettoyage de package staging pour cette promotion.

Le contrôleur utilise `compose.deployment.yml` et les deux overlays de production, vérifie les labels OCI, le réseau exact et les secrets. Il démarre PostgreSQL/migration, S3, API et web ; aucun Caddy de production ni Mailpit. Le mode staging `storage-bootstrap` reste interdit en production : ne pas contourner cette garde par un faux environnement.

Après démarrage sain du **seul S3 de production** et avant tout upload CMS, préparer un fichier JSON0600 privé pour la CLI dédiée :

```json
{
  "environment": "production",
  "project": "courses-production",
  "expectedNewEmptyService": true,
  "origin": "https://chatgpt-courses.com",
  "endpoint": "http://<CURRENT_S3_PRIVATE_IPV4>:8333",
  "accessKeyFile": "<PRODUCTION_ROOT>/secrets/production-s3-access-key",
  "secretKeyFile": "<PRODUCTION_ROOT>/secrets/production-s3-secret-key",
  "receiptFile": "<PRODUCTION_ROOT>/private/<NEW_STORAGE_RECEIPT>.json"
}
```

Les chemins remplacés doivent correspondre exactement à ceux approuvés et codés dans la garde de cible de la CLI, sans élargir celle-ci. Commande :

```sh
node <CONTROLLER_ROOT>/scripts/deployment/production-storage-setup.mjs initialize <PRIVATE_INPUT_JSON>
```

Avant de lire les clés, la CLI vérifie `courses-production-s3-1`, labels projet/service, image SeaweedFS4.52 par digest, santé, deux réseaux exacts, IP interne et volume `/data` de production. L’image est `chrislusf/seaweedfs:4.52@sha256:57877e32bb90073b37dc109b438ba66e84fd5ed9ced5f5c04f56444ef243ce59`. Le service ne réutilise aucun volume/secret/bucket de staging. L’API accède à `http://s3:8333`, les clients à l’origine HTTPS racine, en mode path-style.

L’initialisation exige une liste signée de buckets **vide**, puis crée seulement `courses-editorial-production` et `courses-personal-production`. Elle vérifie une règle CORS exacte : origine racine HTTPS, GET/HEAD/PUT, seul en-tête Content-Type, ETag exposé,300 secondes ; aucune origine supplémentaire. Le403 des listes anonymes ne prouve pas à lui seul le refus d’un GET d’objet. Aucun retry automatique : après une création partielle ou un échec, conserver le reçu et diagnostiquer ; un nouveau lancement refusera un service déjà non vide. Ne pas supprimer les buckets pour obtenir un passage vert.

## 5. Préparer un CMS de production propre

Utiliser les sources auteur originales approuvées et un plan de production neuf :14 identités pédagogiques,28 traductions FR/EN et18 fichiers localisés, dont14 RESOURCE et4 SOLUTION. Ne copier ni base de staging, ni sessions/comptes/fixtures, ni rôles, droits ou import bindings ; ne pas promouvoir l’adaptation FREE temporaire de recette. L’accès auteur est M01/méthode FREE, autres contenus PROTECTED.

Le cycle utilise les endpoints REST editorial/assets/sélection normaux, avec session/CSRF, permissions minimales et contrôle de révision ; pas les CLI d’import locales/test ni les helpers limités à staging. Créer un acteur technique de production autorisé, journaliser chaque mutation sans rejouer un résultat ambigu, puis le désactiver et révoquer ses rôles ; vérifier le refus de son ancien cookie. Ne pas réactiver un acteur de recette.

Créer d’abord les ressources FR dans l’ordre des dépendances, enfants avant parents ; uploader les18 fichiers avec nom localisé et finalité correcte. Finaliser documents et métadonnées FR avant de créer EN depuis ces révisions stables ; terminer EN, vérifier readiness et publier/sélectionner les enfants avant leurs parents. Les UUID d’assets et de versions sont ceux effectivement renvoyés en production. Les corrigés restent dans les champs dédiés SOLUTION, jamais dans les médias RESOURCE.

Avant validation du CMS, comparer les données et l’inventaire complet des objets avant/après, vérifier l’absence de comptes/grants étrangers et contrôler les fichiers par le parcours REST réel. Vérifier signatures/échéances wire, MIME, disposition, taille et hash ; observer aussi le refus d’un GET anonyme d’objet privé. Les accès protégés et les corrigés doivent refuser l’anonyme selon leur contrat. Aucun compte, fichier privé ou URL signée dans les preuves publiques.

## 6. Observer puis consigner la production

Le workflow doit terminer application, smoke externe et activation avec les mêmes provenance/manifeste. Un service sain ou un DNS correct ne suffit pas à annoncer « en ligne ». Contrôle existant, qui inclut des requêtes négatives/session/CSRF et ne se limite pas à GET :

```sh
node <CONTROLLER_ROOT>/scripts/deployment/smoke.mjs \
  --origin https://chatgpt-courses.com --environment production --stripe-enabled false
```

Observer réellement HTTPS racine/www, routes publiques FR/EN, CMS publié, fichiers autorisés/refusés et rendu visuel. Vérifier les voisins après le déploiement et comparer leurs33 conteneurs à l’inventaire initial. Ne renseigner les langues indexables qu’après ces contrôles : canonical, hreflang, sitemap et règles noindex doivent correspondre à la production publiée.

Conserver preuves de release et de migrations, snapshot du frontal/Compose, vérification des données/objets, arrêt de l’acteur technique et sauvegarde propre à la production. Planifier séparément fréquence/rétention, copie hors hôte, restauration, espace disque, destinataire d’alerte et objectifs de reprise ; la commande de moniteur ne les décide pas. SMTP reste à configurer et tester avant d’annoncer l’envoi d’emails réel. Aucun de ces contrôles ne ferme les incidents historiques, ne réalise un essai apprenant ni n’autorise une offre achetable ou LIVE.


## Réception réalisée et prochain exercice

Les contrôles réels sont dans [P22](../evidence/P22.md) et [ses preuves](../evidence/P22-production-checks.json) : quatre services sains,87 tables restaurées (85 tables applicatives et deux de sessions),18 objets avec octets/métadonnées égaux, un payload outbox authentifié,22 fichiers vérifiés sur le PC hors espace synchronisé. La clé de récupération est copiée dans un répertoire séparé protégé par ACL ; aucun support physique indépendant ni ordonnanceur n’est déclaré. Le moniteur ponctuel n’envoie pas de notification.

Le CLI d’objets de production exige HTTPS. L’export par endpoint HTTP interne a été refusé avant lecture des objets et conservé ; ne pas contourner cette garde par un faux APP_ENV=test sur la source. La continuation utilise le certificat réel de l’origine et une résolution bornée au conteneur d’export, avec GET/HEAD sur les seuls préfixes S3 depuis l’ingress privé. Seule cette route temporaire conserve l’autorisation signée par en-tête ; les routes publiques gardent leur suppression d’Authorization/Cookie/CSRF. Toutes les exceptions et la maintenance sont retirées après capture/restauration. Un prochain exercice exige sa propre fenêtre, des identités courantes et une nouvelle revue ; les scripts privés de ce lot sont consommés et ne sont pas des commandes de reprise automatique.

Copier les dépendances des outils depuis le commit épinglé, y compris scripts/container/web-entrypoint.mjs importé par http.mjs ; le bundle minimal de release ne suffit pas. Après toute interruption, conserver intention, reçus et état autoritaire avant une continuation distincte. Ne jamais supprimer un volume, recréer une clé, réécrire un reçu ou rejouer une mutation ambiguë pour obtenir un résultat vert. La fréquence, la rétention, un observateur extérieur et un canal d’alerte autorisé restent à établir en P23.

Le message technique ACCOUNT_CREATED est conservé chiffré dans l’outbox, worker désactivé. Avant de configurer SMTP et d’activer ce worker, inventorier les messages encore admissibles et établir leur traitement ainsi que les destinataires explicitement autorisés ; ne pas envoyer ce message technique ni purger la file par défaut. La désactivation de l’acteur CMS ne constitue pas une autorisation d’envoi.

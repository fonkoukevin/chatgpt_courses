# FINAL-01 — préparation de P22 et P23

Reprise ultérieure après « tu peux deployer » : [le domaine et le VPS déjà fournis sont retrouvés](P22-target-observed.md), puis DNS/HTTP/SSH observés en lecture seule. L’attente porte maintenant sur l’accès OVH et la configuration réelle de production, pas sur un nouveau choix de cible. Aucune mutation ni production déployée ; les constats initiaux ci-dessous restent historiques.

Complément ultérieur du **27 novembre 2026 — OWNER-01** : l’utilisateur [déclare sa validation globale](OWNER-01.md) du dossier livré et demande la suite. Cette attente est levée ; les paragraphes historiques ci-dessous restent datés. La [préparation P22 actuelle](P22.md) conserve le manifeste exact et les entrées manquantes. Domaine et hôte sont demandés ; aucun plan ou déploiement de production n’est exécuté.

Complément observé le **27 novembre 2026 à 19:35:54 UTC** : la [livraison de recette](FINAL-01-staging-delivery.md) a passé avec la CI main, les images exactes, une sauvegarde chiffrée copiée hors hôte, sa restauration isolée et le retrait de la maintenance. Le moniteur canonique ponctuel ne relève aucune alerte ; aucune surveillance planifiée ni notification n’est installée. La production et les paiements LIVE restent fermés. Les étapes de préparation ci-dessous demeurent utiles pour les éléments non configurés.

La publication CMS ultérieure est également [clôturée à20:35:25UTC](FINAL-01-cms-publication.md), avec comparaisons des85 tables et de tous les objets, puis [recette finale](FINAL-01-staging-qa.md). La sauvegarde du jour précède ces nouveaux acteurs et versions CMS : sa réutilisation repose sur les preuves de conservation liées, sans prétendre qu’un nouveau dump après publication a été créé. Les nouvelles lignes CMS et les opérations sont tracées dans leurs journaux immuables. La fréquence des sauvegardes et la surveillance durable restent des décisions d’exploitation à établir.

État initial de préparation, conservé comme tel : **préparation locale, aucune nouvelle livraison ni exploitation planifiée exécutée**. Les observations initiales de cible et la revue du protocole figurent dans [l’inventaire de préparation](FINAL-01-delivery-preparation.json). À cet instant, les dernières corrections locales attendaient leur CI et leur livraison sur le schéma 21. Ce constat initial est distinct du complément de livraison ci-dessus.

## P22 — promotion conditionnée par une cible réelle

La procédure de référence est [deploy.md](../runbooks/deploy.md), complétée par [backup-restore.md](../runbooks/backup-restore.md) et [rollback.md](../runbooks/rollback.md). Les paragraphes historiques de ces runbooks décrivent leurs anciennes releases ; la livraison préparée ici est **21→21**, sans nouveau schéma ni réutilisation d’un manifeste historique limité à 20.

| Étape | Résultat concret attendu avant de poursuivre |
| --- | --- |
| Achever la recette actuelle — réalisé | PR14/CI main, images publiées une fois et manifeste conservé ; sauvegarde chiffrée, copie PC/retour et restauration isolée réelles.85 tables hors sessions,28 objets et cinq services contrôlés ;26 autres conteneurs d’origine préservés. [Livraison](FINAL-01-staging-delivery.md). |
| Clore les fenêtres — réalisé | Caddy original dans le même inode et verrous de livraison puis CMS clôturés. La publication v2 est venue après la conservation de livraison, dans une fenêtre distincte, avec réutilisation explicitement justifiée de la sauvegarde du jour. Nouvelle comparaison exhaustive85 tables/tous les objets et28 autres conteneurs,18 assets réutilisés et gratuité temporaire P18 préservée. [CMS](FINAL-01-cms-publication.md). |
| Établir la cible production | Fournir la cible autorisée, origine HTTPS/DNS, projet et volumes distincts, stockage privé, secrets référencés et sauvegarde hors hôte. Aucun environnement GitHub production ni installation sous la racine production attendue n’a été trouvé dans les périmètres inspectés ; cela ne prouve pas l’absence de toute infrastructure ailleurs. Aucun hébergement ou compte n’est créé par cette préparation. |
| Préparer les protections | Créer/configurer l’environnement production sur des faits réels, avec branche protégée et politique du runbook. Ne pas recopier la configuration TEST de staging. Fixer `APPROVED_STAGING_RELEASE_SHA256` à l’empreinte exacte du manifeste effectivement reçu et validé en recette. |
| Planifier puis déployer | Exécuter d’abord le précontrôle `operation=plan` sur cette cible réellement configurée. Promouvoir ensuite les **mêmes digests**, sans rebuild. Pour une base existante : nouvelle sauvegarde vérifiée, quiescence et version SQL observée. La dispense `first_install_empty_database=true` exige une base réellement observée vide. |
| Observer le résultat | Smoke HTTPS, chaîne session/CSRF et accès/refus pertinents, état SQL/objets, isolation et conservation des autres projets ; conserver les reçus. Un lien `current` ou un état healthy seul ne démontre pas cette réception. |

La réouverture commerciale reste distincte : la validation globale ultérieure du propriétaire est enregistrée dans OWNER-01 ; auteur/contact, format/langues/conditions/prix réels et réserves d’accès restent à traiter sans transformer une autoévaluation ou un succès ultérieur en correction d’une cause inconnue. Le code courant refuse LIVE en production ; une clé ou une configuration ne constitue pas une activation. Aucun choix commercial manquant n’est inventé ici.

## P23 — observation et sauvegardes vérifiables

Références : [incident-monitoring.md](../runbooks/incident-monitoring.md), [backup-restore.md](../runbooks/backup-restore.md), [monitor.mjs](../../scripts/deployment/monitor.mjs). Le compte de déploiement inspecté n’avait pas de crontab ; les timers accessibles ne montraient aucun timer Courses. Les autres comptes et les ordonnanceurs extérieurs n’ont pas été exclus. Aucune fréquence opérationnelle existante n’est donc revendiquée.

Les outils de maintenance et leurs imports doivent être copiés depuis un commit contrôlé dans un nouvel espace privé : le bundle de déploiement minimal ne les transporte pas tous. Après une livraison et une sauvegarde réelles, le contrôle ponctuel préparé est :

```bash
"$NODE_BIN" "$TOOLS_ROOT/scripts/deployment/monitor.mjs" \
  --origin "$PUBLIC_ORIGIN" \
  --backup-receipt "$VERIFIED_BACKUP_RECEIPT" \
  --disk-path "$DATA_DIRECTORY" \
  --max-backup-age-seconds 86400 \
  --min-disk-free-bytes 5368709120
```

Cette commande, initialement préparée, a ensuite été **exécutée une seule fois** avec le reçu réel de la livraison : HTTP disponible, sauvegarde âgée de 1 131 secondes et 49 901 068 288 octets libres, sans alerte aux seuils inchangés. La [preuve de livraison](FINAL-01-staging-delivery.md) conserve ce résultat et ses limites. Aucun chemin d’infrastructure privé n’est publié. Le staging observé a Basic désactivé : ne pas lui ajouter de credentials Basic. TLS et le nom d’hôte restent vérifiés. Pour les futures observations, conserver l’heure, le code de sortie et les champs expurgés : **0** sans alerte, **2** avec alertes, **1** pour un échec global/configuration. Le moniteur vérifie HTTPS/santé PG, âge/statut du reçu et espace libre ; il ne vérifie pas à lui seul les archives, leur copie hors hôte ou les droits d’un apprenant.

| Action à mettre en place sur une décision réelle | Preuve de mise en service nécessaire |
| --- | --- |
| Sauvegarde cohérente et copie indépendante | Fenêtre exclusive bornée, écrivains exclus, dump/objets cohérents, chiffrement authentifié, copie vérifiée et clé séparée. Conserver le vrai SHA de reçu ; ne pas changer sa date pour satisfaire un seuil. |
| Répétition de restauration | Nouvelle cible PG/S3 isolée, toutes les tables et tous les objets comparés, clé outbox conservée, limites des payloads réellement testés ; durée de reprise de service mesurée sur une volumétrie représentative. |
| Fréquence et conservation | Le runbook propose 02:00 et 14:00 UTC, puis un dimensionnement de sept points quotidiens et quatre hebdomadaires. Ce sont des hypothèses à confirmer avec fenêtres, capacité et conservation des données ; aucun timer, purge, RPO ou SLA n’en est déduit. |
| Observation hors de l’hôte | Choisir une cible extérieure existante, une fréquence et un responsable. Une sonde sur le serveur ne constate pas sa disparition. |
| Notification autorisée | Définir le destinataire/canal puis observer un test reçu avant de déclarer l’alerte en service. Le CLI n’envoie aucune notification et aucun message n’a été envoyé par ce lot. |

En incident, conserver les codes et faits autoritaires avant nettoyage. Une connexion imprévue, une écriture ou une échéance dépassée arrête le protocole et conserve les verrous/preuves ; aucun retour d’image, redémarrage, retrait de gate ou effacement de volume n’est automatique. Le workflow de livraison ne connaît pas l’échéance privée de l’opérateur : une nouvelle lecture de readiness juste avant dispatch est requise ; une attente excessive en file ou une expiration impose un diagnostic avant reprise. Une restauration de données et un retour d’images compatibles restent deux opérations distinctes. Aucun rejeu financier, attribution manuelle ou import P18 n’est nécessaire pour cette préparation d’exploitation.

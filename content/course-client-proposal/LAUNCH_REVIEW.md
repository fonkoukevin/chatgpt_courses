# Revue éditoriale et décisions de lancement

État actualisé le **27 novembre 2026 — OWNER-01**. La relecture assistée, les 223 contrôles de sources et les 18 contrôles du lecteur sont réalisés. La publication CMS v2 et la recette technique de staging sont observées. **Le propriétaire a déclaré la validation globale du dossier livré ; l’essai apprenant reste `NOT_PERFORMED`.** Les décisions commerciales de la [fiche inactive](v1/offer-editorial-draft.json) restent ouvertes.

## Validation propriétaire déclarée

Le **27 novembre 2026**, le propriétaire a déclaré : « c'est bon c'est valider passe a la suite ». La [preuve OWNER-01](../../docs/evidence/OWNER-01.json) enregistre cette déclaration et la rattache aux trente sources, au lecteur et aux versions CMS du dossier FINAL-01 livré. Le statut est `OWNER_VALIDATION_DECLARED`.

Cette validation globale est déclarée dans la conversation. Les lectures individuelles des modules et des langues n’ont pas été observées ; aucun relevé détaillé, nom public ou signature n’a été fourni. Les détails de lecture ci-dessous restent donc non renseignés. La déclaration n’a modifié aucun état éditorial du CMS. Les preuves historiques et le manifeste du lecteur conservent leur état au moment de leur génération ; OWNER-01 est l’enregistrement ultérieur distinct.

## Lire le parcours

Un parcours de revue concret :

1. Ouvrir la recette en [français](https://staging.chatgpt-courses.com/fr) puis en [anglais](https://staging.chatgpt-courses.com/en). Depuis le catalogue, ouvrir le parcours puis M06 pour relire les consignes effectivement publiées.
2. Utiliser le [mapping des versions et liens de découverte](../../docs/evidence/FINAL-01-cms-publication.json), expliqué dans la [preuve de publication CMS](../../docs/evidence/FINAL-01-cms-publication.md), pour distinguer la version courante et les anciennes v1, puis comparer avec les sources du lecteur local ci-dessous.
3. Noter un retour complémentaire par module et langue si nécessaire, puis transmettre séparément les décisions de lancement demandées en fin de fiche. Ces précisions peuvent compléter la validation globale déclarée dans OWNER-01.

Le lecteur local regroupe les douze leçons, leurs exercices et quiz, ainsi que les dix-huit supports. Les bonnes réponses et corrigés sont repliés pour permettre une lecture avant comparaison. Il s’agit d’un outil pour le relecteur, avec les corrigés inclus, distinct du parcours apprenant et de ses permissions serveur.

Depuis la racine :

```powershell
.\scripts\courses.cmd run content:review
```

Ouvrir ensuite [le lecteur local](../../.runtime/course-editorial-review/review.html). Son manifeste, généré avant OWNER-01, conserve l’empreinte de chaque source et son état historique `PENDING` ; il reste inchangé. Après un changement de source, régénérer le lecteur et préciser quelles sources ont effectivement été relues. Les supports et règles détaillés restent dans [EDITORIAL_PREPARATION.md](EDITORIAL_PREPARATION.md) et [ALIGNMENT_MATRIX.md](ALIGNMENT_MATRIX.md).

| Module | Sources de référence | Point de décision humain | Détail de lecture FR / EN |
| --- | --- | --- | --- |
| M01 | [FR](v1/fr/m01.json), [EN](v1/en/m01.json), BR01/TR01 et tableau | La consigne permet-elle de produire huit lignes utiles et trois questions sans compte ni IA ? | Non renseigné / Non renseigné |
| M02 | [FR](v1/fr/m02.json), [EN](v1/en/m02.json) | Le périmètre, le calcul et les conditions de démarrage sont-ils compréhensibles sans engagements ajoutés ? | Non renseigné / Non renseigné |
| M03 | [FR](v1/fr/m03.json), [EN](v1/en/m03.json), méthode de prompt | Les sept paramètres et deux contrôles sont-ils exploitables, avec exécution ChatGPT facultative et explicitement distinguée ? | Non renseigné / Non renseigné |
| M04 | [FR](v1/fr/m04.json), [EN](v1/en/m04.json), modèle et corrigé BR01 | Les sept rubriques permettent-elles une proposition de deux pages après mise en page ? Les autres formulations fidèles restent-elles recevables ? | Non renseigné / Non renseigné |
| M05 | [FR](v1/fr/m05.json), [EN](v1/en/m05.json), grille et corrigé | Les vingt contrôles et blocages sont-ils applicables à la révision du travail, avec justifications plutôt qu’une validation prétendue ? | Non renseigné / Non renseigné |
| M06 | [FR](v1/fr/m06.json), [EN](v1/en/m06.json), BR02, emails et corrigé | Le transfert explique-t-il les deux contraintes et une éventuelle alternative soumise à l’accord du client, sans envoyer les emails ? | Non renseigné / Non renseigné |

Un retour exploitable indique : module, langue, source ou passage, difficulté rencontrée, correction souhaitée et conclusion après lecture. OWNER-01 rattache la déclaration globale aux empreintes du dossier livré. Un retour ultérieur peut préciser les lectures effectivement réalisées et la version concernée.

## Constats de préparation

Les faits canoniques sont cohérents : BR01 vaut1200€ HT face à un plafond rédactionnel de1400€, avec quinze jours ouvrés après réception des éléments **et** validation du brief. BR02 vaut1400€ avant intégration face à un plafond **global** de1200€, demande au moins dix jours contre cinq souhaités et propose une option à1180€ sans À propos, sous accord. Les quatre pages finales restent en français dans les deux versions pédagogiques. Ces montants sont des données d’exercice.

La consigne anglaise M06 précisait « agreed alternative ». Elle dit désormais « an alternative subject to the client’s agreement », en cohérence avec le français et le corrigé. L’email demande aussi de confirmer le périmètre proposé plutôt qu’un périmètre déjà accepté. Ces deux clarifications conservent objectifs, quiz et barème. Le dossier auteur reste nommé `v1` ; ce nom ne définit pas la version pédagogique du CMS. La publication technique est effectivement observée : **cours, module M06 et activité M06 en CMS v2**, avec M01 à M05 et leurs activités en CMS v1 et **18 fichiers de support réutilisés**. Les anciennes versions v1, les notes et les conditions achetées sont préservées. La [preuve de publication CMS](../../docs/evidence/FINAL-01-cms-publication.md) relie cette publication, la conservation des données, la clôture de la fenêtre CMS et les 36 GET anonymes réussis ; elle ne constitue pas une approbation humaine.

La recette finale a également passé : **8/8 contextes FR/EN à 320/390/768/1440**, avec 24 captures examinées et deux états d’accès supplémentaires vus ; **M06 4/4**, avec quatre captures examinées ; contrôles de politique HTTP avec huit GET et deux blocages attendus. ACCESS-02 a réellement confirmé deux ressources accessibles en GET 200 et quatre corrigés refusés en 404, sans création de compte ni retry. La [preuve publique de QA staging](../../docs/evidence/FINAL-01-staging-qa.md) est disponible. Ces contrôles et vues de l’assistant restent distincts de la revue pédagogique humaine et d’un essai apprenant.

La pré-revue ne démontre ni durée de réalisation, ni facilité d’apprentissage observée, ni exécution réelle d’un prompt dans ChatGPT. Les corrigés sont rédigés pour l’apprentissage. Aucun média, auteur, résultat commercial ou service de correction humaine supplémentaire n’est établi par cette préparation.

## Décisions à prendre lors de la revue finale

1. **Format proposé** : textes et ressources Markdown actuellement disponibles, ou médias à produire avant de les promettre.
2. **Langues du lancement** : français d’abord ou français/anglais, à décider séparément de la validation du dossier FR/EN.
3. **Auteur et contact public** : nom public, courte présentation factuelle et adresse de contact réellement suivie.

Ces réponses servent à compléter les brouillons existants, sans déduire une identité d’un compte Git ou une politique d’un jeu de test. Aucun choix n’est présélectionné comme décision acquise dans les données de l’offre.

Après ces réponses, les conditions restantes se complètent dans [PUBLIC_INFORMATION_DRAFT.md](PUBLIC_INFORMATION_DRAFT.md) et la fiche d’offre : prix/devise/fiscalité, accès, actualisations, aide, identité/conditions applicables, remboursements et conservation. Elles ne sont pas inventées pour avancer. Les réserves techniques P12/P15/P19 restent distinctes ; leur état figure dans [AUD-07](../../docs/evidence/AUD-07.md).

L’essai apprenant reste **`NOT_PERFORMED`** : il consiste à faire réellement accomplir le parcours, conserver les productions et difficultés observées, puis relever séparément lecture, usage de l’outil, rédaction et vérification. Les comptes et durées des tests techniques ne remplacent pas cet essai.

La livraison de recette et la publication CMS sont réalisées, et la validation globale du propriétaire est déclarée. La suite technique est [P22 vers le domaine et le VPS déjà désignés](../../docs/evidence/P22.md) : accès DNS OVH attendu, raccordement et configuration de production à préparer et vérifier. L’essai apprenant et les décisions explicites manquantes restent distincts. Les brouillons restent inactifs : format, langues de lancement, auteur/contact, prix et conditions ne sont pas décidés par la validation du dossier. Aucune vente, activation LIVE ou livraison de production n’est déclarée.

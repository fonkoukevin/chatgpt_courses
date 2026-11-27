# FINAL-01 — recette finale de staging

La recette technique observée après la [publication CMS et sa clôture](FINAL-01-cms-publication.md) a passé : **8 contextes généraux FR/EN, 4 contextes M06 et 2 vues complémentaires des accès anonymes**. Les **30 images** ont été examinées par l'opérateur technique root. [Preuve structurée](FINAL-01-staging-qa.json).

La cible est la source `5bd59c64aa18b60da6e1060bc0131864f809be11`, manifeste `fa3eafe15194461b64f99e87bd7227836a70bac2848638d13793a6f75657525d`, schéma 21, après retrait confirmé de la gate CMS. Les reçus de publication, sauvegarde, clôture et des 36 GET anonymes sont liés par SHA dans la preuve. Cet assemblage est local et n'a relancé aucun navigateur, test ou accès réseau.

| Observation réelle | Résultat |
| --- | --- |
| Accueil, parcours et essai M01, FR/EN, largeurs 320/390/768/1440 | 8/8 contextes ; 24 captures ; navigation, clavier et absence de débordement horizontal vérifiés |
| Carte d'accès anonyme du parcours, FR/EN, 1440×1000 | 2/2 états résolus ; liens de connexion visibles après 401 anonyme |
| Politique de staging | 8 lectures 200 ; directives noindex/nofollow/noarchive, robots interdisant la racine et sitemap vide ; POST et origine étrangère bloqués avant transmission |
| Activité M06, FR/EN, 390/1440 | 4/4 contextes ; instructions lisibles, ancien libellé absent ; email vérifié dans le DOM hors des quatre captures |
| Téléchargements RESOURCE | 2 POST d'accès puis 2 GET signés immédiats 200 ; MIME, disposition, tailles et empreintes vérifiés ; échéance API identique aux paramètres signés |
| Accès SOLUTION anonymes | 4 POST refusés 404 ; aucun GET de corrigé ; aucun compte créé ni retry |

Les deux captures initiales de parcours sur desktop affichent l'état transitoire de vérification des accès. Elles restent conservées avec les 22 autres images initiales ; les deux [vues complémentaires](FINAL-01-staging/course-access-supplement-77e55f03-b782-448b-aa97-78afe66967ea/observations.json) montrent l'état final anonyme attendu après disparition du texte de chargement. Images : [FR](FINAL-01-staging/course-access-supplement-77e55f03-b782-448b-aa97-78afe66967ea/fr-1440-course-access-resolved.png) · [EN](FINAL-01-staging/course-access-supplement-77e55f03-b782-448b-aa97-78afe66967ea/en-1440-course-access-resolved.png).

Les quatre captures M06 ont été copiées à l'identique dans un nouveau dossier public, avec vérification SHA et conservation des originaux : [FR 390px](FINAL-01-staging/m06-f9ae5023-9b05-4532-8766-4d9d26c05971/fr-390-m06-instructions.png) · [FR 1440px](FINAL-01-staging/m06-f9ae5023-9b05-4532-8766-4d9d26c05971/fr-1440-m06-instructions.png) · [EN 390px](FINAL-01-staging/m06-f9ae5023-9b05-4532-8766-4d9d26c05971/en-390-m06-instructions.png) · [EN 1440px](FINAL-01-staging/m06-f9ae5023-9b05-4532-8766-4d9d26c05971/en-1440-m06-instructions.png). Elles montrent les instructions de production ; la clause du courriel a été contrôlée dans le DOM, hors de ces viewports. Le [rapport général](FINAL-01-staging/browser-459b2373-09bf-4be3-ba66-74c3338b6e94/observations.json) et le [rapport de politique](FINAL-01-staging/browser-459b2373-09bf-4be3-ba66-74c3338b6e94/policy-and-review.json) restent intacts.

Les observations navigateur ont relayé seulement des GET/HEAD sur l'origine attendue, sans cookie ou autorisation transmis. Les six POST de contrôle d'accès aux fichiers constituent une observation distincte autorisée ; aucune URL signée, valeur de session, corps privé ou identifiant de corrigé n'est publié ici. Le téléchargement expiré n'a pas été retesté pendant cette recette finale. Les directives de staging ne prouvent pas une désindexation effective par les moteurs.

Cette recette ponctuelle et ces captures de viewport ne valent ni certification d'accessibilité, essai apprenant, revue pédagogique humaine, activation commerciale, paiement LIVE ou déploiement en production. **La revue humaine reste à effectuer.** Les incidents historiques ACCESS-01, P12/P15/P19 restent ouverts ; aucun succès actuel n'en établit la cause ni la résolution.

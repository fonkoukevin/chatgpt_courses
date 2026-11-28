# P22 — cible retrouvée et accès DNS nécessaire

Le **27 novembre 2026**, après « tu peux deployer », la reprise retrouve dans [P21](P21.md) le domaine `chatgpt-courses.com` et le VPS `vps-a567141b.vps.ovh.net` déjà fournis par l’utilisateur. Aucune décision de remplacement n’a été retrouvée. Le précédent diagnostic « domaine/hôte inconnus » confondait l’absence de configuration production avec l’absence de cible fournie ; il est corrigé par ce constat ultérieur. Les anciens reçus restent inchangés.

La [preuve filtrée](P22-target-observed.json) conserve les observations réelles :

| Contrôle | Observation |
| --- | --- |
| DNS domaine et `www` | Tous deux répondent `A 213.186.33.5` ; aucun AAAA ou CNAME observé |
| VPS et recette | IPv4 `54.37.159.97` ; le DNS de recette pointe déjà vers cette adresse |
| DNS autoritaires publiés | `dns106.ovh.net`, `ns106.ovh.net` |
| HTTP du domaine | 302 vers `http://www.chatgpt-courses.com` ; aucune réponse HTTPS obtenue par les sondes, erreurs de transport conservées |
| SSH du VPS | Lecture réelle réussie, clé existante et empreinte IP précédemment approuvée, vérification stricte ; aucune nouvelle clé acceptée |
| Services existants | 33 conteneurs relevés : 27 actifs, 6 arrêtés ; environ49,9 Go libres ; aucune écriture ou interruption |
| Production existante | Aucune installation trouvée aux trois emplacements attendus vérifiés ; autres emplacements non exclus, base vide non prouvée |
| Accès OVH | Gestionnaire ouvert dans Brave, page de connexion affichée ; zone non ouverte, aucun identifiant secret lu ou saisi |

Le premier essai SSH utilisait le nom du VPS, absent du fichier des hôtes connus, et a été refusé. Le second utilise l’identité IP déjà approuvée, comme les opérateurs précédents. Aucun relâchement de la vérification SSH. Un clic navigateur a échoué faute de géométrie ; la navigation clavier a ensuite réellement ouvert la page de connexion. Ces limites ne sont pas masquées.

## Changement DNS préparé, non appliqué

Dans la zone `chatgpt-courses.com`, inspecter les lignes réellement présentes et conserver leur état avant de remplacer les deux adresses web :

| Nom relatif | Type | Valeur observée | Valeur cible |
| --- | --- | --- | --- |
| `@` | A | `213.186.33.5` | `54.37.159.97` |
| `www` | A | `213.186.33.5` | `54.37.159.97` |

Les trois MX observés, les TXT/emails, les sous-domaines de recette et les autres enregistrements restent à préserver. Aucun AAAA n’est ajouté par défaut. Une résolution DNS seule ne remplace pas l’inventaire de la zone OVH. La connexion utilisateur est demandée dans l’onglet ouvert ; aucun mot de passe n’est demandé dans la conversation.

Le changement DNS ne termine pas P22. Le frontal partagé exige encore une configuration production contrôlée ; le contrôleur actuel réserve son chemin partagé à staging et extrait le bundle du commit des images. Il faudra préparer une solution explicitement épinglée et testée pour conserver les images reçues sans masquer une différence de contrôleur. Configuration/secrets, base/migrations, contenu/stockage/email selon le périmètre ouvert, sauvegarde et recette HTTPS/navigateur restent à réaliser. Les helpers de staging ne sont pas réutilisés en changeant simplement leur environnement.

**Aucun déploiement production effectué**, aucun environnement GitHub créé, aucune mutation DNS/serveur/base/CMS, aucun email ou paiement. Le manifeste reçu demeure celui de [P22](P22-release-manifest.json). Les contrôles de ce lot portent sur l’identification, les sondes DNS/HTTP/SSH et la cohérence documentaire ; aucune nouvelle suite applicative ni recette visuelle de production n’est annoncée.

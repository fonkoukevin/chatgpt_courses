# FINAL-01 — publication technique CMS et conservation

La publication technique réelle a créé **3 versions CMS v2, 6 traductions publiées et 6 sélections FR/EN**, en réutilisant les **18 assets** existants. Les preuves de préparation (**17 contrôles locaux et PostgreSQL isolé**) restent distinctes des opérations observées sur staging. [Preuve structurée](FINAL-01-cms-publication.json).

La source de rédaction reste dans `content/course-client-proposal/v1` : ce nom de dossier ne désigne pas la version CMS. Le cours, le module M06 et son activité disposent maintenant d’une version CMS **v2** ; les modules M01 à M05, leurs activités et la méthode conservent leurs versions CMS **v1**. Le mapping public et les liens de découverte proviennent uniquement du vrai reçu de versions.

Le dry et l’apply ont utilisé deux acteurs techniques distincts, tous deux désactivés avec rejet de leur ancienne session par 401. La comparaison exhaustive couvre **85 tables hors sessions**, sans suppression : seules six anciennes traductions changent `revision` et `updated_at`, avec un incrément observé de **+9** pour chacun des six compteurs et une date monotone. Les anciennes données privées, financières, droits, assets et le compte non attribué sont conservés. Aucune provenance n’est déduite pour ce compte.

Le premier comparateur apply a été refusé : trois événements réels `REVISE` figuraient encore comme `METADATA` dans le manifeste attendu. Le reçu d’opération et ce manifeste original restent intacts. Un manifeste dérivé distinct corrige uniquement ces trois libellés, après contrôle du source applicatif et des journaux, validation stricte et revue root explicite. La comparaison corrigée des 85 tables a ensuite passé ; aucun changement des règles générales, du contenu publié ou du compte non attribué, ni rejeu de publication, n’a été nécessaire.

Les **28 objets** ont été comparés pendant la fenêtre CMS : octets, empreintes, MIME et disposition concordent, sans écriture S3 et avec retrait du seul conteneur d’export. Le contrôle de clôture relie ces preuves SQL et objets ; Caddy retrouve ses octets et son inode d’origine, les **28 autres conteneurs** sont inchangés et la fenêtre CMS est fermée.

Le [refus initial avant acteur](FINAL-01-cms-preflight-attempt-01.md) et son verrou restent conservés. La règle historique n’a pas été élargie : le protocole distinct préserve l’exception exacte, sans changer ce compte ou ses droits. La sauvegarde du jour précède les deux acteurs ultérieurs et reste liée à ses propres preuves de copie et restauration.

Après clôture, **36 GET anonymes** ont passé : 28 versions courantes, 6 anciennes versions v1 et 2 catalogues. Les catalogues FR/EN contiennent chacun les 7 cartes attendues ; aucun POST, credential ou cookie n’a été transmis. Cette observation HTTP ne constitue pas une recette visuelle. **La revue humaine reste en attente** ; aucune approbation pédagogique, aucun essai apprenant, activation commerciale ou déploiement de production n’est déduit de cette réussite technique.

Les pièces de l’[ouverture initiale refusée](FINAL-01-cms-open-attempt-01.md) sont référencées séparément par rôle et SHA de fichier. Elles ne sont pas présentées comme une ouverture réussie ; seuls les reçus natifs confirmés fondent les faits de publication et de clôture.

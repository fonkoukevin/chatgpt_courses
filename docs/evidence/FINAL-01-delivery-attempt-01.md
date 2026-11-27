# FINAL-01 — refus de la première fenêtre de livraison

Le27novembre2026, la première phase `gate` a refusé `AUD_BACKUP_OTHER_CONTAINERS_CHANGED` après un préflight réussi. Le protocole s’est arrêté. Les relevés ont confirmé Caddy strictement original, ses octets/inode inchangés, cinq services Courses sains et aucun arrêt API/web. Aucune sauvegarde ou restauration n’avait commencé. Une clé neuve protégée et les espaces opérateur privés avaient été créés ; ils sont conservés, sans présenter cette clé inutilisée comme une sauvegarde.

Le diagnostic a isolé la différence aux empreintes des listes de montages Docker. Deux lectures ciblées supplémentaires ont conservé les entrées complètes : les26 ensembles étaient identiques, toutes les destinations uniques et chaque ancienne empreinte a été reconstruite exactement par permutation. Sept listes ont changé d’ordre entre les deux lectures. Aucun champ connu ou inconnu n’a été retiré pour obtenir ce résultat. Les autres catégories contrôlées — identités, états, images, Config, HostConfig et réseaux — étaient inchangées.

La cause du refus est donc établie : le helper comparait l’ordre brut de la liste `Mounts`, alors que cet ordre varie sans changer les montages. Cette conclusion concerne le protocole opérateur et ne résout aucun incident historique d’accès ou S3.

Après revue, la fenêtre a été close avec un reçu `ABORTED_BEFORE_GATE`. Les seuls verrous de cette exécution ont été archivés avec leurs octets et empreintes ; aucun reload, arrêt, redémarrage ou changement de données PostgreSQL/S3 n’a été effectué. Le refus initial reste un échec conservé, sans reprise jusqu’à obtenir vert.

La correction est préparée dans deux familles privées V2 distinctes : validation des destinations absolues, canoniques et uniques, puis tri de la **liste complète** avant empreinte. Les champs, y compris inconnus, et tous les autres contrôles restent comparés. Elle ne change pas l’application ni ses images déjà publiées. Une nouvelle exécution nécessite validation de ces outils et une fenêtre neuve.

[Preuves expurgées et empreintes](FINAL-01-delivery-attempt-01.json). Ce document décrit cette première tentative ; il ne revendique aucun déploiement ou résultat de la suivante.

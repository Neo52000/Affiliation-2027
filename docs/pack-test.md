# Pack 2027 en environnement local

Exécuter `pnpm exec vitest run src/lib/livraison-locale.test.ts` avec Node 22.13 ou supérieur. Les tests utilisent SQLite en mémoire et des réponses Stripe simulées.

Le module serveur reçoit une base SQLite, une clé de test, un secret de signature de test et un transport HTTP. La commande associe un dossier HTML de confiance à une session. Seule l’empreinte du jeton aléatoire est stockée. Le jeton permet plusieurs téléchargements pendant 24 heures après création si le paiement est confirmé. La purge intervient lors des accès ou par appel explicite.

Le traitement attend les octets bruts avant décodage et la valeur de Stripe-Signature. Une notification valide déclenche une vérification indépendante de la session. Le passage au statut payé est atomique. Une panne du prestataire doit conduire à une nouvelle tentative.

## Avant toute commercialisation

La démonstration du quiz reste gratuite et indépendante. Aucun endpoint ne dessert ce module. Le HTML de production devra être généré côté serveur à partir de données validées. Prévoir un stockage privé durable partagé, une purge planifiée, une remise confidentielle du jeton, les reprises après interruption, les remboursements et la validation des conditions de vente. Tester ensuite le parcours complet en environnement Stripe de test avant toute décision de mise en service.

- [Vérifier la signature](https://docs.stripe.com/webhooks/signature)
- [Livrer après confirmation du règlement](https://docs.stripe.com/checkout/fulfillment)

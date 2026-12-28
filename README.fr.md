# AF Tweaker for YouTube™

[English](README.md) | [Українська](README.uk.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Español](README.es.md) | **Français** | [Italiano](README.it.md)

Anciennement « Save YouTube Transcript as a formated text file ».

https://youtu.be/3clVUVhE4jA

Cette extension pour YouTube a été créée à l'origine pour exporter les sous-titres dans un fichier texte,
mais ses fonctionnalités ont quelque peu évolué avec le temps.
C'est désormais une extension avec plusieurs fonctions que j'utilise de temps en temps.

## Extension pour Chrome

[chromewebstore](https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo)

## Extension pour Firefox

[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/)

## Fonctionnalités

- Bouton de chargement de la transcription (il faut la charger avant de pouvoir l'utiliser)
- Ouverture de la transcription dans un nouvel onglet pour la lire plus confortablement
- Enregistrement de la transcription dans un fichier texte mis en forme (un fichier md, lisible avec n'importe quel éditeur de texte ou avec Visual Studio Code)
- Bouton pour doubler la vitesse de YouTube
- Bouton pour copier le lien nettoyé dans le presse-papiers (seul l'identifiant de la vidéo est conservé : le temps, la playlist et tous les autres paramètres sont supprimés)

Lorsque l'extension est activée, elle réinitialise la vitesse du lecteur vidéo : la vitesse ne peut donc être réglée qu'avec elle.
Les diffusions en direct font exception : la commande de vitesse de YouTube y fonctionne toujours.

L'extension mémorise la vitesse et la rétablit au rechargement de la page (jusqu'à 300 chaînes).

Sur les Shorts, elle fonctionne différemment :

- Bouton plein écran (il peut être désactivé dans les paramètres)
- Bouton pour doubler la vitesse de la vidéo en cours ; la vidéo suivante démarre à la vitesse normale
- Lecture et pause avec la barre d'espace
- Masquage des boutons « Save », « Share » et « Remix » de YouTube (chacun a sa propre case à cocher dans les paramètres)

Sur la page d'accueil, la barre d'espace fait défiler les vidéos par rangées entières : la rangée du haut est entièrement visible, juste sous l'en-tête de YouTube.
La page suivante commence par la rangée du bas qui n'était pas entièrement affichée (le pourcentage à partir duquel une rangée est considérée comme entièrement affichée se règle dans les paramètres, 97 % par défaut).

## Limites

- La vitesse mémorisée ne s'applique qu'au lecteur principal : ni à l'image dans l'image, ni aux Shorts, ni aux aperçus au survol.
- L'extension ne fonctionne que sur www.youtube.com, pas sur YouTube Music, YouTube Studio ni sur le site mobile (m.youtube.com).

## Captures d'écran

![1.png](screens/1/1.jpg)

![2.png](screens/1/2.png)

![3.png](screens/1/3.png)

## Développement

L'extension elle-même n'a aucune dépendance. Les tests automatisés (Vitest + jsdom) nécessitent Node.js :

```bash
npm install
npm test
```

## Licence : MIT

YouTube est une marque de Google LLC. Cette extension n'est ni affiliée à Google ni approuvée par Google.

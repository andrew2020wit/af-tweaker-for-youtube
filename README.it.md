# AF Tweaker for YouTube™

[English](README.md) | [Українська](README.uk.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | [Español](README.es.md) | [Français](README.fr.md) | **Italiano**

In precedenza «Save YouTube Transcript as a formated text file».

https://youtu.be/3clVUVhE4jA

Questa è un'estensione per YouTube nata per esportare i sottotitoli in un file di testo,
ma con il tempo le sue funzionalità sono in parte cambiate.
Ora è un'estensione con diverse funzioni che uso di tanto in tanto.

## Estensione per Chrome

[chromewebstore](https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo)

## Estensione per Firefox

[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/)

## Funzionalità

- Pulsante per caricare la trascrizione (va caricata prima di poterla usare)
- Apertura della trascrizione in una nuova scheda per leggerla più comodamente
- Salvataggio della trascrizione come file di testo formattato (un file md, apribile con qualsiasi editor di testo o con Visual Studio Code)
- Pulsante per raddoppiare la velocità di YouTube
- Pulsante per copiare il link ripulito negli appunti (viene conservato solo l'id del video: il tempo, la playlist e tutti gli altri parametri vengono rimossi)

Se l'estensione è attiva, reimposta la velocità del lettore video, quindi la velocità si può cambiare solo con questa estensione.
Le dirette sono l'eccezione: lì continua a funzionare il controllo della velocità di YouTube.

L'estensione ricorda la velocità e la ripristina quando si ricarica la pagina (fino a 300 canali).

Negli Shorts funziona in modo diverso:

- Pulsante per lo schermo intero (si può disattivare nelle impostazioni)
- Pulsante per raddoppiare la velocità del video corrente; il video successivo parte a velocità normale
- Riproduzione e pausa con la barra spaziatrice
- Possibilità di nascondere i pulsanti «Save», «Share» e «Remix» di YouTube (ognuno ha la propria casella nelle impostazioni)

Nella pagina principale la barra spaziatrice scorre i video per righe intere: la riga in alto è completamente visibile, subito sotto l'intestazione di YouTube.
La pagina successiva inizia con la riga in basso che non era mostrata per intero (la percentuale da cui una riga è considerata mostrata per intero si imposta nelle impostazioni, 97% per impostazione predefinita).

## Limitazioni

- La velocità memorizzata vale solo per il lettore principale: non per il picture-in-picture, gli Shorts o le anteprime al passaggio del mouse.
- L'estensione funziona solo su www.youtube.com, non su YouTube Music, YouTube Studio o sul sito per dispositivi mobili (m.youtube.com).

## Screenshot

![1.png](screens/1/1.jpg)

![2.png](screens/1/2.png)

![3.png](screens/1/3.png)

## Sviluppo

L'estensione in sé non ha dipendenze. I test automatici (Vitest + jsdom) richiedono Node.js:

```bash
npm install
npm test
```

## Licenza: MIT

YouTube è un marchio di Google LLC. Questa estensione non è affiliata a Google né approvata da Google.

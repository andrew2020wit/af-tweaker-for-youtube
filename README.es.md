# AF Tweaker for YouTube™

[English](README.md) | [Українська](README.uk.md) | [Русский](README.ru.md) | [Deutsch](README.de.md) | **Español** | [Français](README.fr.md) | [Italiano](README.it.md)

Antes «Save YouTube Transcript as a formated text file».

https://youtu.be/3clVUVhE4jA

Esta es una extensión para YouTube que se creó originalmente para exportar los subtítulos a un archivo de texto,
pero con el tiempo su funcionalidad ha cambiado un poco.
Ahora es una extensión con varias funciones que uso de vez en cuando.

## Extensión para Chrome

[chromewebstore](https://chromewebstore.google.com/detail/save-youtube-transcript-a/cmahblfkoacaigpfdefeoapecbccogoo)

## Extensión para Firefox

[addons.mozilla.org](https://addons.mozilla.org/firefox/addon/youtube-transcript-to-text/)

## Funciones

- Botón para cargar la transcripción (hay que cargarla antes de trabajar con ella)
- Abrir la transcripción en una pestaña nueva para leerla con más comodidad
- Guardar la transcripción como archivo de texto con formato (un archivo md que se puede abrir con cualquier editor de texto o con Visual Studio Code)
- Botón para duplicar la velocidad de YouTube
- Botón para copiar el enlace limpio al portapapeles (solo se conserva el id del vídeo: se eliminan el tiempo, la lista de reproducción y todos los demás parámetros)

Si la extensión está activada, restablece la velocidad del reproductor, por lo que la velocidad solo se puede cambiar con ella.
Las emisiones en directo son la excepción: allí sigue funcionando el control de velocidad del propio YouTube.

La extensión recuerda la velocidad y la restaura al recargar la página (hasta 300 canales).

En Shorts funciona de otra manera:

- Botón de pantalla completa (se puede desactivar en los ajustes)
- Botón para duplicar la velocidad del vídeo actual; el siguiente vídeo empieza a velocidad normal
- Reproducción y pausa con la barra espaciadora
- Ocultar los botones «Save», «Share» y «Remix» de YouTube (cada uno tiene su propia casilla en los ajustes)

En la página principal, la barra espaciadora desplaza los vídeos por filas completas: la fila superior se ve entera, justo debajo del encabezado de YouTube.
La página siguiente empieza por la fila inferior que no se mostraba completa (el porcentaje a partir del cual una fila se considera completa se define en los ajustes, 97 % de forma predeterminada).

## Limitaciones

- La velocidad guardada solo se aplica al reproductor principal: no a la imagen en imagen, a Shorts ni a las vistas previas al pasar el cursor.
- La extensión solo funciona en www.youtube.com, no en YouTube Music, YouTube Studio ni en el sitio móvil (m.youtube.com).

## Capturas de pantalla

![1.png](screens/1/1.jpg)

![2.png](screens/1/2.png)

![3.png](screens/1/3.png)

## Desarrollo

La extensión en sí no tiene dependencias. Las pruebas automatizadas (Vitest + jsdom) necesitan Node.js:

```bash
npm install
npm test
```

## Licencia: MIT

YouTube es una marca comercial de Google LLC. Esta extensión no está afiliada a Google ni cuenta con su respaldo.

/**
 * The texts of the guide. scenes: the captions by the scenes and steps of record.js; chapters: the chapters of the video
 * description. The names of YouTube's buttons and of the settings stay in English, as on the pages.
 */
export const texts = {
    en: {
        title: 'AF Tweaker for YouTube™',
        subtitle: 'Transcript export, speed per channel, clean links, better Shorts',
        guide: 'Video guide',
        pageAddress: 'Page address',
        copiedLink: 'Copied link',
        installTitle: 'Install the extension',
        installNote: 'Free and open source. Collects no data.',
        trademark: 'YouTube is a trademark of Google LLC. This extension is not affiliated with or endorsed by Google.',
        scenes: {
            buttons: {
                heading: 'Buttons under the video',
                intro: 'The extension adds a row of buttons between the player and the video title.',
                row: 'Load the transcript, open it with chapters, read it in a new tab, download it, copy the link, set the speed.',
            },
            transcript: {
                heading: 'Transcript',
                load: 'The first button loads the transcript. Do this before exporting it.',
                loaded: 'The transcript opens next to the video, in a larger font.',
                chapters: 'The second button also opens the list of chapters, if YouTube shows it for the video.',
                chaptersLoaded: 'Now jump between the chapters. The loaded transcript can still be exported.',
            },
            newTab: {
                heading: 'Read in a new tab',
                open: 'The third button opens the loaded transcript in a new tab.',
                page: 'A clean page to read, with a table of contents made of the chapters.',
                links: 'Every time is a link to that second of the video.',
            },
            markdown: {
                heading: 'Save as a file',
                download: 'The fourth button downloads the loaded transcript as a Markdown file.',
                result: 'Title, chapters and time links are kept. Any text editor opens it.',
            },
            copyUrl: {
                heading: 'Clean link',
                copy: 'The fifth button copies a clean link to the video.',
                result: 'The time, the playlist and all other parameters are removed.',
            },
            speed: {
                heading: 'Speed for each channel',
                set: 'Choose 1X, 1.5X or 2X: the speed is remembered for this channel.',
                otherChannel: 'A video of another channel plays at its own speed, 1X by default.',
                restored: 'Back on the first channel, 2X is on again. Change the speed only with these buttons.',
            },
            shorts: {
                heading: 'Shorts',
                buttons: 'Shorts get two buttons of their own: fullscreen and double speed.',
                speed: '2X works for the current Short. The next one starts at the normal speed.',
                space: 'Space pauses and plays the Short.',
                fullscreen: 'Fullscreen stays on when you switch to another Short. Press Esc to close it.',
            },
            home: {
                heading: 'Home page',
                scroll: 'On the home page, Space scrolls by whole rows of videos.',
                rows: 'The top row is always fully visible, right under the YouTube header.',
            },
            options: {
                heading: 'Settings',
                open: 'Chrome: right-click the extension icon → Options. Firefox: Add-ons and themes → the extension → Preferences.',
                settings: 'Set the transcript font size, hide the Shorts buttons you do not need, and save.',
            },
        },
        chapters: {
            buttons: 'Buttons under the video',
            transcript: 'Load the transcript and chapters',
            newTab: 'Read the transcript in a new tab',
            markdown: 'Save the transcript, copy a clean link',
            speed: 'Speed for each channel',
            shorts: 'Shorts',
            home: 'Home page: scroll by rows',
            options: 'Settings',
        },
    },
    ru: {
        title: 'AF Tweaker for YouTube™',
        subtitle: 'Экспорт расшифровки, скорость для каждого канала, чистые ссылки, удобные Shorts',
        guide: 'Видеогайд',
        pageAddress: 'Адрес страницы',
        copiedLink: 'Скопированная ссылка',
        installTitle: 'Установите расширение',
        installNote: 'Бесплатно, с открытым кодом. Не собирает данные.',
        trademark: 'YouTube является товарным знаком Google LLC. Расширение не связано с Google и не одобрено ею.',
        scenes: {
            buttons: {
                heading: 'Кнопки под видео',
                intro: 'Расширение добавляет ряд кнопок между плеером и названием видео.',
                row: 'Загрузить расшифровку, открыть её с главами, читать в новой вкладке, скачать, скопировать ссылку, выбрать скорость.',
            },
            transcript: {
                heading: 'Расшифровка',
                load: 'Первая кнопка загружает расшифровку. Сделайте это перед экспортом.',
                loaded: 'Расшифровка открывается рядом с видео, более крупным шрифтом.',
                chapters: 'Вторая кнопка ещё и открывает список глав, если YouTube показывает его для этого видео.',
                chaptersLoaded: 'Теперь можно переходить по главам. Загруженную расшифровку по-прежнему можно экспортировать.',
            },
            newTab: {
                heading: 'Чтение в новой вкладке',
                open: 'Третья кнопка открывает загруженную расшифровку в новой вкладке.',
                page: 'Чистая страница для чтения с оглавлением из глав видео.',
                links: 'Каждая отметка времени ведёт на эту секунду видео.',
            },
            markdown: {
                heading: 'Сохранение в файл',
                download: 'Четвёртая кнопка скачивает загруженную расшифровку в формате Markdown.',
                result: 'Название, главы и ссылки на время сохраняются. Файл откроет любой текстовый редактор.',
            },
            copyUrl: {
                heading: 'Чистая ссылка',
                copy: 'Пятая кнопка копирует чистую ссылку на видео.',
                result: 'Время, плейлист и все остальные параметры удаляются.',
            },
            speed: {
                heading: 'Скорость для каждого канала',
                set: 'Выберите 1X, 1.5X или 2X: скорость запомнится для этого канала.',
                otherChannel: 'Видео другого канала идёт со своей скоростью, по умолчанию 1X.',
                restored: 'На первом канале снова включается 2X. Меняйте скорость только этими кнопками.',
            },
            shorts: {
                heading: 'Shorts',
                buttons: 'В Shorts появляются две свои кнопки: полный экран и двойная скорость.',
                speed: '2X действует на текущий ролик. Следующий начнётся с обычной скоростью.',
                space: 'Пробел ставит ролик на паузу и запускает его.',
                fullscreen: 'Полный экран остаётся и при переходе к другому ролику. Выход: Esc.',
            },
            home: {
                heading: 'Главная страница',
                scroll: 'На главной пробел прокручивает страницу целыми рядами видео.',
                rows: 'Верхний ряд всегда виден полностью, сразу под шапкой YouTube.',
            },
            options: {
                heading: 'Настройки',
                open: 'Chrome: правый клик по значку расширения → «Параметры». Firefox: «Дополнения и темы» → расширение → «Настройки».',
                settings: 'Задайте размер шрифта расшифровки, скройте лишние кнопки Shorts и сохраните.',
            },
        },
        chapters: {
            buttons: 'Кнопки под видео',
            transcript: 'Загрузка расшифровки и глав',
            newTab: 'Чтение расшифровки в новой вкладке',
            markdown: 'Сохранение расшифровки, чистая ссылка',
            speed: 'Скорость для каждого канала',
            shorts: 'Shorts',
            home: 'Главная: прокрутка рядами',
            options: 'Настройки',
        },
    },
};

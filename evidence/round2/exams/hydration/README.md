# Диагностика локального стенда Next 16.0.7

26 декабря, время UTC. `PORT=3520 npm run dev:e2e`, затем после прогрева `PORT=3520 REUSE_SERVER=1 node_modules/.bin/playwright test e2e/exams-navigation.spec.ts e2e/exams.spec.ts --workers=1 --timeout=45000`. В режиме Turbopack на меняющихся маршрутах часть загрузок зависла до гидратации. Из 16 начатых сценариев 12 прошли, три завершились ошибкой, один прерван для диагностики. В сетевом ответе на `/_next/static/chunks/app_layout_tsx_43c438e8._.js` у всех трёх отказов статус 200, Content-Length 0, Cache-Control no-store, must-revalidate. Время Last-Modified совпадает с секундой запроса. Ни ошибки сервера на этом адресе, ни ошибки JavaScript в трассировке не было. При отдельном GET в 10:29:02 UTC ответ того же адреса уже 345 байтов. Оставшийся на диске файл тоже 345 байтов. Гипотеза о чтении во время перезаписи требует отдельного разбора в dev-сборщике.

| Время | ETag | Снимок запроса и DOM |
| --- | --- | --- |
| 10:26:47 | `W/"0-1a2b1e385c9"` | [Прямой вход преподавателя](teacher.trace.zip) |
| 10:27:39 | `W/"0-1a2b1e450c4"` | [Отказ sessionStorage](sessionStorage.trace.zip) |
| 10:28:31 | `W/"0-1a2b1e51b01"` | [Длинные данные](widths.trace.zip) |

Для локального просмотра выполнить `node_modules/.bin/playwright show-trace evidence/round2/exams/hydration/sessionStorage.trace.zip` и открыть Network. Все данные пользователей и токены в записи из локальных e2e-фикстур.

После остановки своего процесса 3520 каталог `.next/dev` отложен вне worktree. Чистый запуск `IS_WEBPACK_TEST=1 PORT=3520 npm run dev:e2e` переключает встроенный custom server Next на Webpack без изменений в репозитории. Те же три сценария на 320×640 и 1440×900 прошли с тем же пределом времени. При проверке `sessionStorage` вызов `setItem` выбрасывает DOMException. Ученик видит предупреждение, может выбрать вариант и завершить попытку.

## Сравнение с production

В отдельной копии `npm run build -- --webpack` остановилась на лишнем экспорте FetchAllCourses в app/catalog/(courses-list)/all/page.tsx базы 42086f8. Подтверждены и аналогичные поля FetchCreatedCourses, fetchMyCourses в created и my. Координатор получил ошибки `msg_12b7b3b6f7b3` и `msg_9fe9cf7a5aaa`. Проверка через отдельные экспериментальные compile и generate закончилась ошибкой повторного переименования proxy.js и в результат не включена. В копии последовательно применены только два патча foundation `c191812e714f6a188e81baabc1642dd24182b9ce` и `70ace98acebd4ee5483a237cbc41d8f08343d459`. В ветке exams их нет.

Для однопоточной локальной сборки заданы `CIRCLE_NODE_TOTAL=2 LOTOS_E2E=1 NEXT_PUBLIC_H5P_PLAYER_ORIGIN=https://h5p.example.test NEXT_PUBLIC_API=/api SERVER_API_URL=http://127.0.0.1:3520/api NEXT_TELEMETRY_DISABLED=1 npm run build -- --webpack`. Код выхода 0, проверены типы, статические страницы 24/24. Для локального запуска использованы те же e2e-фикстуры. Первый способ передать production через preload оставил dev-раздачу ассетов и вернул 404, прогон снят. При повторе параметры переданы в вызов Next напрямую в памяти без правок файлов стенда.

```sh
sed -e 's@from "\./@from "./e2e/@g' -e 's/dev: true, hostname/dev: false, webpack: true, hostname/' e2e/server.mjs | NODE_ENV=production PORT=3520 node --input-type=module
# Из второго терминала в основном worktree
PORT=3520 REUSE_SERVER=1 node_modules/.bin/playwright test e2e/exams-navigation.spec.ts --workers=1 --timeout=45000 --trace=on -g 'Отказ sessionStorage|Преподаватель не видит вопросы|Семь ширин'
```

На сборке `AiThQpyaZ5eY_6R0R9zmH` все шесть проверок прошли за 8,6 с. [Сводка trace](production-network.txt) охватывает 192 HTTP-загрузки скриптов с положительным _transferSize, без чтений из кэша. Ответы 200, пустых нет. Первоначальная загрузка app/layout-a997de1eff2ae38d.js в каждом контексте составила 7794 байта сжатого тела, 20698 байтов без сжатия через curl. Проблема пустого чанка на этих проверках наблюдалась только у dev Turbopack. Настройки сборки проекта не менялись.

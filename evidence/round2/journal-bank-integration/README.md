# Журнал, банк вопросов и меню курса

Ветка `tarkue/dec2-journal`. Первый merge `53d9bb7` объединил `fa8333a` и `c81dab2`. Второй merge `68fd6d893128ed7c283848ac2417566bce0048df` добавил `0e20c5b`. Оба исходных отчёта и кадры сохранены без изменений — [журнал](../journal/README.md), [банк](../bank/README.md). Проверка git diff для этих каталогов и [foundation](../foundation/README.md) не обнаружила различий с соответствующими коммитами.

## Разрешение конфликтов

В каждом срезе относительно принятой версии изменён только index.tsx. Добавлены публичный импорт из @/src/widgets/course и один TeacherCourseSidebar внутри Workspace. В журнале он стоит после CourseLink и получает courseId={course}, ready={lessons.isSuccess}, title={info.data?.title}. В банке он стоит перед ссылкой на курс и получает courseId={course}, ready={list.isSuccess}, title={courseInfo.data?.title}. Оба ключа включают пользователя, роль и курс.

Сравнение src с c81dab2 даёт изменения только в src/pages/journal и src/pages/bank. Изменения e2e/server.mjs относительно foundation ограничены импортом и вызовом journalFixture. Банк уже подключён. Конфликтов в общей оболочке, провайдере или Container не было.

## Совместный прогон

- `PORT=3514 npm run dev:e2e` и `PORT=3514 REUSE_SERVER=1 npx playwright test e2e/{journal,bank,course-nav}.spec.ts --workers=2`. В первом прогоне 93/94. При холодной компиляции маршрута курса переход из версий к курсу у преподавателя превысил 15 секунд. В журнале Next компиляция этого маршрута для параллельного запроса заняла 21,4 секунды.
- Повтор всех трёх файлов с отдельным каталогом результатов `--output=/tmp/jmerge-repeat`, без смены кода, числа исполнителей и таймаутов — 94/94 за 1,4 минуты. По 38 у банка и журнала, 18 у меню курса.
- `npx tsc --noEmit` — код 0. `npm run lint` — код 0, 6 предупреждений о неиспользуемых переменных в неизменённых файлах course-action, admin/courses, application-list и homework-actions-block. Первый запуск ESLint совпал с очисткой test-results в Playwright, поэтому полный lint запущен повторно.
- `git diff --check c81dab2 HEAD -- src e2e stories` — чисто.

## Независимая проверка

Orca task_072912dd55c6, ctx_2d4f2544b059 — [ПРИНЯТЬ](review.md). В [28 замерах](checks.json) на 320 и 1440 px у каждого раздела одно меню с одним активным пунктом. Проверены возврат через меню, Escape и фокус. Два промаха по селектору перепроверены по координатам и клавиатурой. Использовалась эмуляция. [Журнал 320](journal-320-open.png) · [журнал 1440](journal-1440-start.png) · [банк 320](bank-320-open.png) · [банк 1440](bank-1440-start.png).

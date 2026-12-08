/** Reported table/prose boundary, with anonymized server names and hosts. */
export const tableProseRegression = [
    '| Сервер | Хост | Результат |',
    '| --- | --- | --- |',
    '| APP | app.example.test | `exit 0`, сервис работает |',
    '| DB | db.example.test | `exit 0`, база данных работает |',
    'Команды — только чтение: `whoami; hostname; uptime; df -hP /`, плюс `docker ps` на PROD и `systemctl is-active` + `ss -lntp` на DB. Ключи и учётные данные не запрашивал и не выводил.',
    'Одно наблюдение не по запросу, но важное: **72% на корне PROD при 30 G диска** — это ~8 G запаса; я давно вожу `errno 28` в списке инфраструктурных сигналов, теперь его можно ловить заранее.',
    '## Что изменено в автоматизации',
    '- Проверка подключений',
    '- Проверка свободного места',
].join('\n');

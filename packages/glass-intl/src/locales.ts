import type {Dictionary} from './format.js';

/** Strings of `/date`, registered as library defaults; an app may override any key. */
export const dateStrings: Record<'en' | 'ru' | 'de' | 'es' | 'fr' | 'pt', Dictionary> = {
    en: {
        'glass.datetime.justNow': 'just now',
        'glass.datetime.minutesAgo': '{{count}} min ago',
        'glass.datetime.todayAt': 'today at {{time}}',
        'glass.datetime.yesterdayAt': 'yesterday at {{time}}',
    },
    ru: {
        'glass.datetime.justNow': 'только что',
        'glass.datetime.minutesAgo': '{{count}} мин. назад',
        'glass.datetime.todayAt': 'сегодня в {{time}}',
        'glass.datetime.yesterdayAt': 'вчера в {{time}}',
    },
    de: {
        'glass.datetime.justNow': 'gerade eben',
        'glass.datetime.minutesAgo': 'vor {{count}} Min.',
        'glass.datetime.todayAt': 'heute um {{time}}',
        'glass.datetime.yesterdayAt': 'gestern um {{time}}',
    },
    es: {
        'glass.datetime.justNow': 'ahora mismo',
        'glass.datetime.minutesAgo': 'hace {{count}} min',
        'glass.datetime.todayAt': 'hoy a las {{time}}',
        'glass.datetime.yesterdayAt': 'ayer a las {{time}}',
    },
    fr: {
        'glass.datetime.justNow': 'à l’instant',
        'glass.datetime.minutesAgo': 'il y a {{count}} min',
        'glass.datetime.todayAt': 'aujourd’hui à {{time}}',
        'glass.datetime.yesterdayAt': 'hier à {{time}}',
    },
    pt: {
        'glass.datetime.justNow': 'agora mesmo',
        'glass.datetime.minutesAgo': 'há {{count}} min',
        'glass.datetime.todayAt': 'hoje às {{time}}',
        'glass.datetime.yesterdayAt': 'ontem às {{time}}',
    },
};

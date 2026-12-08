import {type Params, intl} from '@duckbug/glass-intl';

/** A kit string the shell reuses (`glass.<key>`), registered by glass-ui. */
export const t = (key: string, params?: Params): string => intl.t(`glass.${key}`, params);

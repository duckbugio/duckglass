/**
 * The state the mock data starts in, for building and capturing every state of a screen:
 * `?scenario=loading|empty|filtered|error|no-access|locked|long|save-error`, kept for the tab's
 * session (`save-error`: the first call of each change fails, so every failure path shows)
 * (`?scenario=` or `?scenario=normal` goes back to the normal data). A native build has no
 * address bar: `VITE_SCENARIO=empty npm run ios:sim` bakes one in.
 */
export const SCENARIOS = [
    'normal',
    'loading',
    'empty',
    'filtered',
    'error',
    'no-access',
    'locked',
    'long',
    'save-error',
] as const;
export type Scenario = (typeof SCENARIOS)[number];

const KEY = 'glass.scenario';
const isScenario = (value: string | null): value is Scenario =>
    SCENARIOS.includes(value as Scenario);

function readScenario(): Scenario {
    if (typeof window === 'undefined') return 'normal';
    const asked = new URLSearchParams(window.location.search).get('scenario');
    if (asked !== null) {
        if (isScenario(asked) && asked !== 'normal') sessionStorage.setItem(KEY, asked);
        else sessionStorage.removeItem(KEY);
    }
    const baked = import.meta.env.VITE_SCENARIO as string | undefined;
    const kept = sessionStorage.getItem(KEY) ?? baked ?? null;
    return isScenario(kept) ? kept : 'normal';
}

/** The scenario of this session. */
export const scenario: Scenario = readScenario();

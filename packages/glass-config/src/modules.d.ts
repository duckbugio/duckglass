// Plugins that ship no declarations; both default-export stylelint plugin objects.
declare module 'stylelint-prettier' {
    import type {Plugin} from 'stylelint';

    const plugin: Plugin;
    export default plugin;
}

declare module 'stylelint-scss' {
    import type {Plugin} from 'stylelint';

    const plugins: Plugin[];
    export default plugins;
}

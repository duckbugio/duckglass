import type {Config} from 'prettier';

/** Same output as `@gravity-ui/prettier-config` 1.1. */
const config: Config = {
    bracketSpacing: false,
    tabWidth: 4,
    printWidth: 100,
    singleQuote: true,
    trailingComma: 'all',
    overrides: [
        {files: ['*.js', '*.jsx', '*.ts', '*.tsx'], options: {parser: 'typescript'}},
        {files: ['*.md', '*.json', '*.yaml', '*.yml'], options: {tabWidth: 2}},
    ],
};

export default config;

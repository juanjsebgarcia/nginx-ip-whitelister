import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
    { ignores: ['node_modules'] },

    eslint.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: { allowDefaultProject: ['eslint.config.js'] },
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            // `_name` marks a parameter that has to be there (Express-style handlers are
            // told apart by how many parameters they declare) but is not used
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrors: 'all' }],
            // numbers in log and error messages are harmless; the rule still rejects
            // objects, null and undefined, which is where it catches real mistakes
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        },
    },

    {
        files: ['test/**/*.ts', 'e2e/**/*.ts'],
        rules: {
            // node:test returns a promise from test(); the runner collects the result itself
            '@typescript-eslint/no-floating-promises': [
                'error',
                { allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['test'] }] },
            ],
            // router tests register handlers that deliberately do nothing
            '@typescript-eslint/no-empty-function': 'off',
        },
    },

    // static/script.js runs in the browser, as plain JavaScript embedded in the admin page
    {
        files: ['static/**/*.js'],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: { globals: globals.browser },
    },

    // the config file itself is plain JavaScript
    {
        files: ['eslint.config.js'],
        extends: [tseslint.configs.disableTypeChecked],
    },

    // must stay last: switches off every rule that would fight Prettier
    prettier,
);

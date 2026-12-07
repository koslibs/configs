import stylistic from '@stylistic/eslint-plugin';
import tsParser from '@typescript-eslint/parser';

import strictReact from './strict/plugin.mjs';

const controlStatements = ['if', 'switch', 'for', 'while', 'do'];

export const strictReactConfig = [
    {
        name: 'koslibs-lint/react-strict',
        files: ['**/*.{js,jsx,mjs,cjs,ts,tsx}'],
        languageOptions: {
            parser: tsParser,
            parserOptions: { ecmaFeatures: { jsx: true } },
        },
        plugins: { '@stylistic': stylistic, 'koslibs-react': strictReact },
        rules: {
            curly: ['error', 'all'],
            'koslibs-react/one-component-per-file': 'error',
            'koslibs-react/no-local-jsx': 'error',
            'koslibs-react/hook-order': 'error',
            'koslibs-react/prefer-use-atom': 'error',
            'koslibs-react/no-inline-jsx-functions': 'error',
            '@stylistic/padding-line-between-statements': [
                'error',
                { blankLine: 'always', prev: '*', next: 'return' },
                { blankLine: 'always', prev: '*', next: controlStatements },
                { blankLine: 'always', prev: [...controlStatements, 'try'], next: '*' },
            ],
            '@stylistic/no-multiple-empty-lines': ['error', { max: 1, maxEOF: 1 }],
        },
    },
];

export default strictReactConfig;

// Rules of React check. If a component breaks these rules, the React Compiler
// skips it without telling you, and the "compiled" benchmark would quietly
// measure plain React. This lint step makes that fail loudly instead.
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist', 'node_modules'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    ...reactHooks.configs.flat['recommended-latest'],
  },
];

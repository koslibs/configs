import { defineConfig, globalIgnores } from './eslint/config.mjs';
import eslintConfig from './eslint/index.mjs';

export default defineConfig(eslintConfig, globalIgnores(['tests/fixtures/react-strict/**']));

# @koslibs/configs

## 3.1.0

### Minor Changes

- [#12](https://github.com/koslibs/configs/pull/12) [`a043f10`](https://github.com/koslibs/configs/commit/a043f1030ab1738f3f5a2b8b7926afcd0a16b3da) Thanks [@holypower777](https://github.com/holypower777)! - Add the opt-in eslint/react-strict preset for React component structure, JSX callbacks, hook grouping and Jotai atom access, with safe whitespace/brace fixes and regression fixtures.

## 3.0.0

### Major Changes

- [`7c1f9bb`](https://github.com/koslibs/configs/commit/7c1f9bb5b655c36a7b14699a818fb0f9225dc6b3) Thanks [@holypower777](https://github.com/holypower777)! - Replace the vulnerable happy-dom dependency with jsdom 29.1.1 and use jsdom as the
  React Rstest preset's default DOM environment. This removes GHSA-834v-8h66-3h79
  without violating Rstest's peer dependency requirements or raising the minimum
  Node version.

    The preset factories and exports are unchanged. Consumers using window.happyDOM,
    an explicit happy-dom environment or Happy DOM-specific options must migrate to
    jsdom. See the Rstest preset documentation for the new environment options.

## 2.0.0

### Major Changes

- [`1afea90`](https://github.com/koslibs/configs/commit/1afea909430d14260765fcc58621c8e77950bfb3) Thanks [@holypower777](https://github.com/holypower777)! - Move the Playwright preset and createPlaywrightConfig to @koslibs/playwright. Remove the ./playwright subpath and root Playwright exports; consumers must import the independent browser-testing package.

    Allow reusable release workflows to run an optional before-validation-command after dependency installation, so packages can prepare their test environment before lint/type/test validation.

## 1.0.1

### Patch Changes

- [`2cb7a66`](https://github.com/koslibs/configs/commit/2cb7a66a561ac91a468ce250ee7d3703d000d3b7) Thanks [@holypower777](https://github.com/holypower777)! - Fix the release test fixture for Changesets 3 on Windows by loading the changelog module through a file URL.

## 1.0.0

### Major Changes

- [`2dbe778`](https://github.com/koslibs/configs/commit/2dbe7785a165ba042b8ffd3f3b79e18e3bfd78f8) Thanks [@holypower777](https://github.com/holypower777)! - Исправлены уязвимости

## 0.2.12

### Patch Changes

- [`0859e98`](https://github.com/koslibs/configs/commit/0859e98e941a71702fc018fa05a84ee33ed81a42) Thanks [@holypower777](https://github.com/holypower777)! - Limit the Lefthook bypass to release-bot Git operations and explicitly enable hooks in the Git push integration test so inherited CI settings cannot disable its checks.

- [#10](https://github.com/koslibs/configs/pull/10) [`da943aa`](https://github.com/koslibs/configs/commit/da943aac8a7b41e711b5581304e43c18e7c83b66) Thanks [@holypower777](https://github.com/holypower777)! - Add `koslibs-lint lint` and `koslibs-lint lint:fix` to run ESLint and Prettier in sequence. Stop on failures and propagate the tool's exit code.

    Require Node.js 24.13.0 or newer and use Node.js 24.13.0 for development and releases.

- [#11](https://github.com/koslibs/configs/pull/11) [`d45cb68`](https://github.com/koslibs/configs/commit/d45cb68f8f87817bb62d8e36d8852a076e1fc166) Thanks [@holypower777](https://github.com/holypower777)! - Add the shared koslibs-release CLI for changesets, versioning, publication and portable Git hooks. Provide reusable release, snapshot and PR-check workflows so consumers can keep only project-specific settings.

    Create a shared Lefthook template only when no main config exists. Preserve existing configs for manual preset setup and remove the direct js-yaml dependency.

## 0.1.0

### Minor Changes

- [#1](https://github.com/koslibs/configs/pull/1) [`1ce0a76`](https://github.com/koslibs/configs/commit/1ce0a76fd13f22a215649f1448b36cb29bba2b85) Thanks [@holypower777](https://github.com/holypower777)! - init configs

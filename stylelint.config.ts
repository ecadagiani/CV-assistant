import type { Config } from 'stylelint';

// eslint-disable-next-line security/detect-unsafe-regex -- run on our own CSS
const SNAKE_OR_KEBAB_CASE = /^_?[a-z][a-z0-9]*(?:[_-][a-z0-9]+)*$/;

/** The CSS rules of the two React apps: the globs are relative to this file, wherever stylelint runs from. */
export default {
  extends: ['stylelint-config-standard'],
  ignoreFiles: [
    '**/dist/**',
    '**/node_modules/**',
    'client/src/components/MessageSkills/SkillItemVariant.tsx', // css`` used as a value: the parser rejects it
  ],
  overrides: [
    {
      // styled-components: CSS in tagged template literals
      customSyntax: 'postcss-styled-syntax',
      files: ['{client,admin}/src/**/*.{ts,tsx}'],
      rules: {
        'media-query-no-invalid': null, // media queries come from interpolations: ${DEVICE.tablet}
        'no-empty-source': null, // styled.div`` is a valid empty component
      },
    },
  ],
  rules: {
    // Names: the project uses snake_case custom properties and keyframes
    'custom-property-pattern': SNAKE_OR_KEBAB_CASE,
    'keyframes-name-pattern': SNAKE_OR_KEBAB_CASE,
    // Exclusive states (&:hover:not(:disabled) then &:disabled) are reported by mistake
    'no-descending-specificity': null,
    // Safari before 18 needs the prefix
    'property-no-vendor-prefix': [true, { ignoreProperties: ['backdrop-filter'] }],

    // Headless UI transition classes: .transition-enterFrom
    // eslint-disable-next-line security/detect-unsafe-regex -- run on our own CSS
    'selector-class-pattern': /^[a-z][a-zA-Z0-9]*(?:-[a-zA-Z0-9]+)*$/,

    'selector-id-pattern': null, // #__next and #root come from the frameworks
  },
} satisfies Config;

import { TECH_PROFICIENCY } from '../../src/constants.js';

// Fictional skill set of the test character: one technology per proficiency level.
const TECHNOLOGY_VALUES = {
  javascript: { value: 'javascript', level: TECH_PROFICIENCY.MASTER },
  python: { value: 'python', level: TECH_PROFICIENCY.FAMILIAR_INTERESTED },
  php: { value: 'php', level: TECH_PROFICIENCY.FAMILIAR_LOW_INTEREST },
  cobol: { value: 'cobol', level: TECH_PROFICIENCY.FAMILIAR_UNINTERESTED },
  rust: { value: 'rust', level: TECH_PROFICIENCY.UNFAMILIAR_INTERESTED },
  haskell: { value: 'haskell', level: TECH_PROFICIENCY.UNFAMILIAR_COMPLEX_INTERESTED },
  fortran: { value: 'fortran', level: TECH_PROFICIENCY.UNFAMILIAR_UNINTERESTED },
};

export default TECHNOLOGY_VALUES;

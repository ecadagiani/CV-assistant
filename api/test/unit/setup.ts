/**
 * Mocks shared by every unit test (src/**\/*.test.ts): the settings come from
 * test/helpers/fakeSettings.ts instead of MongoDB, and the logger writes nothing.
 */
import { vi } from 'vitest';

vi.mock(import('../../src/controllers/settingController/index.ts'), () => import('../helpers/fakeSettings.ts'));
vi.mock(import('../../src/utils/logger/index.ts'));

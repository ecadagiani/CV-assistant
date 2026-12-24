/**
 * Mocks shared by every unit test (src/**\/*.test.ts): the settings have their default values, without MongoDB,
 * and the logger writes nothing.
 */
import { vi } from 'vitest';

vi.mock('../../src/controllers/settingController/index.ts', () => import('../helpers/fakeSettings.ts'));
vi.mock(import('../../src/utils/logger.ts'));

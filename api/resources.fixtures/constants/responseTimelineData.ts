import type { TimelineData } from '../../src/resourceShapes.ts';

import { COMPANY_ENTITY } from './entity.ts';
import TECHNOLOGY_VALUES from './technologyValues.ts';

export const EVENT_CATEGORY = {
  SCHOOL: 'school',
  COMPANY: 'company',
  PROJECT: 'project',
  FREELANCE: 'freelance',
  TEACHING: 'teaching',
  REWARD: 'reward',
} as const;

// Event shape: see src/controllers/responsesController/layouts/timeline/index.ts
export const TIMELINE_DATA: TimelineData = {
  params: {
    skipMinLength: 2,
    skipKeepStartMonth: true,
    skipKeepEndMonth: true,
  },
  events: [
    {
      id: 'initech_degree',
      entityCompany: COMPANY_ENTITY.values.initech_school.value,
      entityTechnologies: [TECHNOLOGY_VALUES.python.value],
      start: new Date(2015, 8),
      end: new Date(2018, 5),
      categories: [EVENT_CATEGORY.SCHOOL],
      timelinePosition: 0,
      title: 'initech_degree_title',
      text: 'initech_degree_text',
      icon: 'icons/school.png',
      iconAlt: 'initech_degree_icon_alt',
      withEventDetail: false,
      skills: [{ id: 'python', name: 'python', icon: 'icons/python.png' }],
    },
    {
      id: 'acme_robotics_job',
      entityCompany: COMPANY_ENTITY.values.acme_robotics.value,
      entityTechnologies: [TECHNOLOGY_VALUES.javascript.value, TECHNOLOGY_VALUES.python.value],
      start: new Date(2018, 8),
      end: new Date(2022, 1),
      categories: [EVENT_CATEGORY.COMPANY],
      timelinePosition: 1,
      title: 'acme_robotics_title',
      summarizedText: 'acme_robotics_summary',
      text: 'acme_robotics_text',
      icon: 'icons/acme.png',
      iconAlt: 'acme_robotics_icon_alt',
      withEventDetail: true,
      withSkillsDetails: true,
      skills: [
        {
          id: 'javascript',
          name: 'javascript',
          icon: 'icons/javascript.png',
          usageRatio: 0.7,
        },
        {
          id: 'python',
          name: 'python',
          icon: 'icons/python.png',
          usageRatio: 0.3,
        },
      ],
      captures: ['placeholder.png'],
    },
    {
      id: 'hackathon_award',
      start: new Date(2023, 3),
      categories: [EVENT_CATEGORY.REWARD, EVENT_CATEGORY.FREELANCE],
      timelinePosition: 0,
      title: 'hackathon_award_title',
      text: 'hackathon_award_text',
      icon: 'icons/award.png',
      iconAlt: 'hackathon_award_icon_alt',
      withEventDetail: false,
    },
    {
      id: 'globex_mission',
      start: new Date(2024, 5),
      ongoing: true,
      categories: [EVENT_CATEGORY.FREELANCE],
      color: 'colors.teal',
      timelinePosition: 1,
      title: 'globex_mission_title',
      text: 'globex_mission_text',
      icon: 'icons/acme.png',
      iconAlt: 'globex_mission_icon_alt',
      withEventDetail: false,
    },
  ],
};

export default TIMELINE_DATA;

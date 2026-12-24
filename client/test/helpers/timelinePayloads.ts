/** The SKILLS and TIMELINE messages of serverPayloads.ts, the two long ones. */
export const SKILLS_MESSAGE = {
  content: [
    {
      key: 'languages',
      links: [],
      skills: {
        A1: {
          item: {
            highlight: true,
            name: 'JavaScript',
            score: 5,
          },
        },
        B1: {
          item: {
            name: 'Python',
            score: 3,
            tooltipText: 'Utilisé pour des scripts',
          },
          variant: {
            name: 'PHP',
            score: 2,
          },
        },
      },
    },
  ],
  date: '2026-12-07T10:00:00.000Z',
  id: 'skills',
  type: 'SKILLS',
};

export const TIMELINE_MESSAGE = {
  content: {
    events: [
      {
        categories: ['school'],
        end: '2018-06-01T00:00:00.000Z',
        entityCompany: 'initech_school',
        id: 'initech_degree',
        kind: 'study' as const,
        skills: [
          {
            id: 'python',
            name: 'Python',
          },
        ],
        start: '2015-09-01T00:00:00.000Z',
        text: 'Un diplôme fictif.',
        timelinePosition: 0,
        title: 'École Initech',
        withEventDetail: false,
      },
      {
        captures: ['http://localhost:3000/images/placeholder.png'],
        categories: ['company'],
        end: '2022-02-01T00:00:00.000Z',
        entityCompany: 'acme_robotics',
        id: 'acme_robotics_job',
        kind: 'work' as const,
        skills: [
          {
            id: 'javascript',
            name: 'JavaScript',
            usageRatio: 0.7,
          },
          {
            id: 'python',
            name: 'Python',
            usageRatio: 0.3,
          },
        ],
        start: '2018-09-01T00:00:00.000Z',
        summarizedText: 'Robots fictifs.',
        text: 'Robin a construit des tableaux de bord fictifs pour robots.',
        timelinePosition: 1,
        title: 'Acme Robotics',
        withEventDetail: true,
        withSkillsDetails: true,
      },
      {
        categories: ['reward', 'freelance'],
        id: 'hackathon_award',
        kind: 'work' as const,
        start: '2023-04-01T00:00:00.000Z',
        text: 'Un prix fictif.',
        timelinePosition: 0,
        title: 'Prix de hackathon',
        withEventDetail: false,
      },
      {
        categories: ['freelance'],
        id: 'globex_mission',
        kind: 'work' as const,
        ongoing: true,
        start: '2024-06-01T00:00:00.000Z',
        text: "Une mission fictive qui continue aujourd'hui.",
        timelinePosition: 1,
        title: 'Mission Globex',
        withEventDetail: false,
      },
    ],
    params: {
      skipMinLength: 2,
    },
  },
  date: '2026-12-07T10:00:00.000Z',
  id: 'timeline',
  type: 'TIMELINE',
};

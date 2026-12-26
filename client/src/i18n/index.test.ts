import { describe, expect, it } from 'vitest';

import i18n, { chooseLanguage, followAnswerLanguage, letAnswerChangeLanguage } from '.';
import en from './en';
import answers from './en/answers';
import common from './en/common';
import contact from './en/contact';
import input from './en/input';
import skills from './en/skills';
import timeline from './en/timeline';
import fr from './fr';

describe('chooseLanguage', () => {
  it('should change the language of the page', () => {
    chooseLanguage('fr');

    expect(i18n.language).toBe('fr');
  });

  it('should keep the choice for the next visit', () => {
    chooseLanguage('fr');

    expect(localStorage.getItem('chosenLanguage')).toBe('fr');
  });
});

describe('followAnswerLanguage', () => {
  it('should follow the language that the visitor writes in, for this visit only', () => {
    letAnswerChangeLanguage();

    followAnswerLanguage('fr', 'detection');

    expect(i18n.language).toBe('fr');
    expect(localStorage.getItem('chosenLanguage')).toBeNull();
  });

  it('should keep the language for the next visit when the visitor asks for it in the chat', () => {
    letAnswerChangeLanguage();

    followAnswerLanguage('fr', 'request');

    expect(localStorage.getItem('chosenLanguage')).toBe('fr');
  });

  it('should keep the language for the next visit even when the page already has it', () => {
    letAnswerChangeLanguage();

    followAnswerLanguage('en', 'request');

    expect(localStorage.getItem('chosenLanguage')).toBe('en');
  });

  it('should change nothing when the visitor chose a language since their question', () => {
    letAnswerChangeLanguage();
    chooseLanguage('en');

    followAnswerLanguage('fr', 'request');

    expect(i18n.language).toBe('en');
  });

  it('should change nothing when the page does not have the language', async () => {
    await i18n.changeLanguage('fr');
    letAnswerChangeLanguage();

    followAnswerLanguage('de', 'request');

    expect(i18n.language).toBe('fr');
    expect(localStorage.getItem('chosenLanguage')).toBeNull();
  });
});

describe('the texts of the page', () => {
  it('should be in one file each: a second one would replace the first', () => {
    const keys = [answers, common, contact, input, skills, timeline].flatMap((texts) => Object.keys(texts));

    expect(new Set(keys).size).toBe(keys.length);
  });

  it('should all be used by the code', () => {
    const sources = import.meta.glob<string>(['../**/*.{ts,tsx}', '!./**', '!../**/*.test.{ts,tsx}'], {
      eager: true,
      import: 'default',
      query: '?raw',
    });
    const code = Object.values(sources).join('\n');

    const unused = Object.keys(en).filter((key) => !code.includes(`'${key.replace(/_(one|other)$/, '')}'`));

    expect(unused).toStrictEqual([]);
  });

  it('should keep a French punctuation mark on the line of its word', () => {
    expect(fr['Read only: nothing is sent']).toBe('Lecture seule\u00A0: rien n’est envoyé.');
  });
});

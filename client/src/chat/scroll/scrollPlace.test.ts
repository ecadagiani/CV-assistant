import { describe, expect, it } from 'vitest';

import { nextPlace, withUnseenAnswer } from './scrollPlace';

describe('nextPlace', () => {
  it('should need the latest answer button when the last question is below the page', () => {
    const place = nextPlace(
      { hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false },
      { distanceToEnd: 250, exchangeTop: 650, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: true });
  });

  it('should be far above when the last answer is more than half a page away', () => {
    const place = nextPlace(
      { hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false },
      { distanceToEnd: 400, exchangeTop: 800, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: true, needsLatestAnswerButton: true });
  });

  it('should change nothing when a visitor reads a long answer near its question', () => {
    const place = nextPlace(
      { hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false },
      { distanceToEnd: 2000, exchangeTop: 80, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false });
  });

  it('should change nothing when the last answer grows far under a visitor who has not moved', () => {
    const place = nextPlace(
      { hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false },
      { distanceToEnd: 400, exchangeTop: 800, isAbove: false, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false });
  });

  it('should still be far above when the visitor comes down but has not reached the end', () => {
    const place = nextPlace(
      { hasUnseenAnswer: false, isFarAbove: true, needsLatestAnswerButton: true },
      { distanceToEnd: 20, exchangeTop: 420, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: true, needsLatestAnswerButton: false });
  });

  it('should still need the latest answer button when the question shows but not the end of a new answer', () => {
    const place = nextPlace(
      { hasUnseenAnswer: true, isFarAbove: false, needsLatestAnswerButton: true },
      { distanceToEnd: 100, exchangeTop: 300, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: true, isFarAbove: false, needsLatestAnswerButton: true });
  });

  it('should be at the last answer when the visitor reaches the end', () => {
    const place = nextPlace(
      { hasUnseenAnswer: true, isFarAbove: true, needsLatestAnswerButton: true },
      { distanceToEnd: 8, exchangeTop: 420, isAbove: true, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false });
  });

  it('should forget the new answer when the chat follows it again', () => {
    const place = nextPlace(
      { hasUnseenAnswer: true, isFarAbove: false, needsLatestAnswerButton: true },
      { distanceToEnd: 100, exchangeTop: 300, isAbove: false, pageHeight: 600 },
    );

    expect(place).toStrictEqual({ hasUnseenAnswer: false, isFarAbove: false, needsLatestAnswerButton: false });
  });
});

describe('withUnseenAnswer', () => {
  it('should need the latest answer button when an answer comes while the visitor reads above', () => {
    const place = withUnseenAnswer({ hasUnseenAnswer: false, isFarAbove: true, needsLatestAnswerButton: false });

    expect(place).toStrictEqual({ hasUnseenAnswer: true, isFarAbove: true, needsLatestAnswerButton: true });
  });
});

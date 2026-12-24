/** The conversation that the tests of the scroll start from: a question, and its answer that streams. */
import { Chat } from './scrolledChat';
import { end, layout, message, moveTo, question, show } from './scrolledList';
import { renderWithStore } from './store';

export const QUESTION = question('question', 'What is the career of Alex?');
export const ANSWER = message('answer', 'Alex built');

/** Shows the conversation, scrolled to its end. */
export function streamAnswer(): void {
  renderWithStore(<Chat />);
  show([QUESTION, ANSWER], 2000);
  moveTo(end());
  layout.chatScrolls = [];
}

/** What a deletion asks before it runs. The note says what the deletion takes along. */
export function deleteWarning(target: string, deletionNote = ''): string {
  return [`Do you really want to delete ${target}?`, deletionNote, 'This cannot be undone.'].filter(Boolean).join(' ');
}

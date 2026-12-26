// The local desk saves the original, a separator and the typed audio notes
// in one reviewed source. Keep the sender and listener within the same limit.
export function transcriptSpace(written,notes=''){
  const count=s=>s?s.split(/[\n\u0085\u2028\u2029]/u).length:0
  return {
    characters:1200-[...written].length-(written?1:0)-[...notes].length,
    lines:12-count(written)-count(notes),
  }
}

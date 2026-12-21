export function snapshot(draft, table) {
  let bound = false,
    form = false
  const visible = (nodes) =>
    nodes
      .filter((b) => !b.hidden)
      .map((b) => {
        const out = { ...b }
        if (b.children) out.children = visible(b.children)
        if (b.type === 'form') form = true
        if (b.type === 'table') {
          if (b.source.mode === 'database') bound = true
          if (b.source.mode !== 'local') out.data = { cols: [], rows: [] }
          if (b.source.mode !== 'remote') out.source = { mode: b.source.mode }
        }
        return out
      })
  const page = {
    ...draft,
    assets: [],
    pages: draft.pages.map((p) => ({ id: p.id, name: p.name, blocks: visible(p.blocks) })),
  }
  return { page, table: bound ? table : { cols: [], rows: [] }, form }
}

const paths = {
  book:'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v14',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h6', pencil:'m4 16 11-11 4 4L8 20l-5 1zm9-9 4 4',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  check:'m5 12 4 4 10-10', alert:'m12 3 10 18H2zm0 6v5m0 3v.2', plus:'M12 5v14M5 12h14',
  right:'m9 5 7 7-7 7', close:'m6 6 12 12M18 6 6 18', bin:'M3 6h18M8 6V3h8v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  external:'M13 4h7v7m0-7L10 14m7-1v7H4V7h7', outline:'M3 6h3m3 0h12M3 12h3m3 0h9M3 18h3m3 0h12',
  arrowUp:'M12 20V4m-7 7 7-7 7 7', arrowDown:'M12 4v16m-7-7 7 7 7-7', more:'M4 12h1m6 0h1m6 0h1',
  link:'M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2',
  alignLeft:'M4 5h16M4 10h10M4 15h16M4 20h10', alignCenter:'M4 5h16M7 10h10M4 15h16M7 20h10', alignRight:'M4 5h16M10 10h10M4 15h16M10 20h10',
  sidebar:'M3 5h18v14H3zM9 5v14', settings:'M3 7h6m4 0h8M3 17h10m4 0h4M9 5h4v4H9zM13 15h4v4h-4z',
  up:'m6 15 6-6 6 6', down:'m6 9 6 6 6-6', type:'M4 6h16M12 6v13M8 19h8', bold:'M7 4h6a4 4 0 0 1 0 8H7zm0 8h7a4 4 0 0 1 0 8H7z',
  highlight:'m4 16 9-12 5 4-9 12H4zm0 4h16', code:'m8 6-6 6 6 6m8-12 6 6-6 6m-2-14-4 16',
  list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1', ordered:'M9 6h12M9 12h12M9 18h12M3 4h2v4M3 10h2v2H3v2h2M3 16h2v4H3m0-2h2',
  note:'M10 6H4v6h5c0 3-2 5-4 6m15-12h-6v6h5c0 3-2 5-4 6', codeblock:'M3 4h18v16H3zm6 5-3 3 3 3m6-6 3 3-3 3',
  table:'M3 4h18v16H3zm0 6h18M3 15h18M10 4v16m5-16v16', attach:'M8 13l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l8-8m-1 11 5-5',
  history:'M3 11a9 9 0 1 1 2 7m-2-7V5m0 6h6m3-4v6l4 2',
  rowAdd:'M3 5h18v6H3zm9 9v7m-4-3h8', rowRemove:'M3 5h18v6H3zm5 13h8',
  columnAdd:'M4 3h6v18H4zm10 9h7m-3-4v8', columnRemove:'M4 3h6v18H4zm10 9h7',
  header:'M3 4h18v16H3zm0 6h18M8 4v6m8-6v6', merge:'M3 5h18v14H3zm3 7h12m-8-3 3 3-3 3', split:'M3 5h18v14H3zm9 0v14m-2-7H6m8 0h4',
} as const
export type IconName = keyof typeof paths
export function Icon({ name }: { name: IconName }) {
  return <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

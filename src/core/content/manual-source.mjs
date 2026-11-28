// Catalog source paths are relative to content. Legacy directory entries remain
// supported for external editor fixtures and older registered workspaces.
export const manualSourceDirectory = entry => entry.sourceDirectory ?? `Products/${entry.directory}`

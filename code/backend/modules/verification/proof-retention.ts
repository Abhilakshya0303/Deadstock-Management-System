export interface StoredProofObject {
  id: string | null;
  name: string;
  created_at?: string | null;
}

const INVENTORY_FOLDER = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function findExpiredOrphanProofKeys(
  inventoryFolder: string,
  objects: StoredProofObject[],
  referencedKeys: ReadonlySet<string>,
  olderThanMs: number
): string[] {
  if (!INVENTORY_FOLDER.test(inventoryFolder)) return [];
  return objects.flatMap((object) => {
    if (!object.id || object.name.includes("/") || !object.created_at) return [];
    const createdAt = Date.parse(object.created_at);
    if (!Number.isFinite(createdAt) || createdAt >= olderThanMs) return [];
    const key = `${inventoryFolder}/${object.name}`;
    return referencedKeys.has(key) ? [] : [key];
  });
}

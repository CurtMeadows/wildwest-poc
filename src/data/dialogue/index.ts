import type { DialogueNode } from "./types"

/**
 * Eagerly import all dialogue JSON files at build time.
 * Vite resolves the glob and inlines the JSON.
 *
 * Keys look like: "./act1/chapter1/elder/1.json"
 */
const modules = import.meta.glob<DialogueNode>("./**/[0-9]*.json", {
  eager: true,
  import: "default",
})

/**
 * Parsed index: dialogueMap[act][chapter][character][id] = DialogueNode
 */
const dialogueMap: Record<
  string,
  Record<string, Record<string, Record<number, DialogueNode>>>
> = {}

for (const [path, node] of Object.entries(modules)) {
  // path example: "./act1/chapter1/elder/3.json"
  const segments = path.replace("./", "").replace(".json", "").split("/")
  if (segments.length !== 4) continue

  const [act, chapter, character, idStr] = segments
  const id = Number(idStr)

  dialogueMap[act] ??= {}
  dialogueMap[act][chapter] ??= {}
  dialogueMap[act][chapter][character] ??= {}
  dialogueMap[act][chapter][character][id] = node
}

/**
 * Get a specific dialogue node by path.
 *
 * @example getNode("act1", "chapter1", "elder", 2)
 */
export function getNode(
  act: string,
  chapter: string,
  character: string,
  id: number
): DialogueNode | undefined {
  return dialogueMap[act]?.[chapter]?.[character]?.[id]
}

/**
 * Get the entry node (id 1) for a character's dialogue tree.
 *
 * @example getEntry("act1", "chapter1", "elder")
 */
export function getEntry(
  act: string,
  chapter: string,
  character: string
): DialogueNode | undefined {
  return getNode(act, chapter, character, 1)
}

/**
 * Get all nodes for a character's dialogue tree.
 *
 * @example getAllNodes("act1", "chapter1", "elder")
 */
export function getAllNodes(
  act: string,
  chapter: string,
  character: string
): Record<number, DialogueNode> | undefined {
  return dialogueMap[act]?.[chapter]?.[character]
}

/**
 * Check if a node id represents the end of dialogue.
 */
export function isEnd(id: number): boolean {
  return id === 0
}

export type { DialogueNode, DialogueChoice } from "./types"

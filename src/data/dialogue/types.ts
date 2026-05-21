export interface DialogueChoice {
  /** Displayed choice text */
  text: string
  /** ID of the next node. 0 = end of dialogue */
  next: number
  /** Optional: jump to a different character's dialogue tree */
  nextCharacter?: string
  /** Optional: condition flag to show this choice (future use) */
  condition?: string
}

export interface DialogueNode {
  /** Numeric ID matching the filename (1.json -> id: 1) */
  id: number
  /** The dialogue text displayed to the player */
  text: string
  /** ID of the previous node, null for the entry node */
  parentId: number | null
  /** Override speaker for interjections from other characters */
  speaker?: string
  /** Player choices. If present, dialogue branches. */
  choices?: DialogueChoice[]
  /** For linear dialogue (no choices). 0 = end of dialogue */
  next?: number
}

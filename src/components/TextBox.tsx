import { useState, useEffect, useRef } from "react"
import type { DialogueNode } from "@/data/dialogue/types"

interface TextBoxProps {
  nodes: Record<number, DialogueNode>
  character: string
  startId?: number
  onEnd?: () => void
}

export function TextBox({
  nodes,
  character,
  startId = 1,
  onEnd,
}: TextBoxProps) {
  const [currentId, setCurrentId] = useState(startId)
  const [displayedText, setDisplayedText] = useState("")
  const [doneTyping, setDoneTyping] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const node = nodes[currentId]
  const speaker = node?.speaker ?? character
  const hasChoices = (node?.choices?.length ?? 0) > 0
  const isEnd = node?.next === 0 && !hasChoices

  // Clear any running interval
  function stopInterval() {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  // When node changes, start typewriter from scratch
  useEffect(() => {
    if (!node) return

    setDisplayedText("")
    setDoneTyping(false)
    let i = 0

    intervalRef.current = setInterval(() => {
      i++
      setDisplayedText(node.text.slice(0, i))
      if (i >= node.text.length) {
        stopInterval()
        setDoneTyping(true)
      }
    }, 30)

    return stopInterval
  }, [currentId]) // keyed on currentId, not node reference

  // Click the box = instantly show full text. Nothing else.
  function handleBoxClick() {
    if (!doneTyping && node) {
      stopInterval()
      setDisplayedText(node.text)
      setDoneTyping(true)
    }
  }

  // Navigate to another node
  function goToNode(nextId: number) {
    if (nextId === 0) {
      onEnd?.()
      return
    }
    setCurrentId(nextId)
  }

  if (!node) return null

  const showNext = !hasChoices && !isEnd && node.next !== undefined

  return (
    <div
      onClick={handleBoxClick}
      className="absolute inset-x-0 bottom-0 cursor-pointer border-t border-border bg-card/90 font-pixel text-card-foreground backdrop-blur-sm select-none"
    >
      <div className="mx-auto max-w-4xl px-6 py-5">
        {/* Speaker name */}
        <div className="mb-1 text-sm tracking-wide text-muted-foreground uppercase">
          {speaker}
        </div>

        {/* Dialogue text */}
        <p className="min-h-[3rem] text-lg leading-relaxed">
          {displayedText}
          {!doneTyping && (
            <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-current align-middle" />
          )}
        </p>

        {/* Next button — styled as a choice */}
        {showNext && (
          <div className="mt-3 flex flex-col gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation()
                goToNode(node.next!)
              }}
              className="cursor-pointer rounded border border-border/50 bg-muted/50 px-4 py-2 text-left text-base text-muted-foreground transition-all duration-150 hover:border-foreground/30 hover:bg-foreground/10 hover:text-foreground focus-visible:border-foreground/30 focus-visible:bg-foreground/10 focus-visible:text-foreground focus-visible:outline-none"
            >
              ▸ Continue
            </button>
          </div>
        )}

        {/* Choice buttons */}
        {hasChoices && (
          <div className="mt-3 flex flex-col gap-2">
            {node.choices!.map((choice, i) => (
              <button
                key={i}
                onClick={(e) => {
                  e.stopPropagation()
                  goToNode(choice.next)
                }}
                className="cursor-pointer rounded border border-border/50 bg-muted/50 px-4 py-2 text-left text-base text-muted-foreground transition-all duration-150 hover:border-foreground/30 hover:bg-foreground/10 hover:text-foreground focus-visible:border-foreground/30 focus-visible:bg-foreground/10 focus-visible:text-foreground focus-visible:outline-none"
              >
                ▸ {choice.text}
              </button>
            ))}
          </div>
        )}

        {/* Status hint */}
        <div className="mt-2 text-right text-xs text-muted-foreground">
          {isEnd
            ? "End"
            : !doneTyping
              ? "Click to finish"
              : hasChoices
                ? "Choose a response"
                : ""}
        </div>
      </div>
    </div>
  )
}

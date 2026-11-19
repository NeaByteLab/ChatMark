import type * as Types from '@app/types.ts'
import Inline from '@app/inline.ts'

/**
 * Block-level markdown parser.
 * @description Parses paragraphs, lists, quotes, and code blocks.
 */
export default class Block {
  /**
   * Match fenced code block.
   * @description Detects triple backtick fences in lines.
   * @param line - Input line to check
   * @returns Regex match array or null
   */
  static fence(line: string): RegExpExecArray | null {
    const match = /^([ \t]*)(`{3,})[ \t]*(.*)$/.exec(line)
    return match === null || (match[3] ?? '').includes('`') ? null : match
  }

  /**
   * Count leading indentation.
   * @description Measures spaces and tabs at line start.
   * @param line - Input line to measure
   * @returns Column count of indentation
   */
  static indent(line: string): number {
    let columns = 0
    for (const char of line) {
      if (char === ' ') {
        columns++
      } else if (char === '\t') {
        columns += 2
      } else {
        break
      }
    }
    return columns
  }

  /**
   * Parse list marker from line.
   * @description Detects bullet or ordered list markers.
   * @param line - Input line to parse
   * @returns List metadata or null
   */
  static list(line: string): Types.ChatmarkList | null {
    const bullet = /^[ \t]*-(?:[ \t]+(.*)|$)/.exec(line)
    if (bullet !== null) {
      return { ordered: false, start: 1, content: bullet[1] ?? '' }
    }
    const orderedMatch = /^[ \t]*(\d{1,9})\.(?:[ \t]+(.*)|$)/.exec(line)
    return orderedMatch !== null
      ? {
        ordered: true,
        start: Number.parseInt(orderedMatch[1] ?? '1', 10),
        content: orderedMatch[2] ?? ''
      }
      : null
  }

  /**
   * Parse markdown into block nodes.
   * @description Converts source text to abstract syntax tree.
   * @param source - Raw markdown input
   * @param depth - Current recursion depth
   * @returns Array of parsed block nodes
   */
  static parse(source: string, depth = 0): Types.ChatmarkBlock[] {
    if (depth > 64) {
      return []
    }
    const lines = source.replace(/\0/g, '\uFFFD').replace(/\r\n?/g, '\n').replace(/\n$/, '').split(
      '\n'
    )
    const blocks: Types.ChatmarkBlock[] = []
    let cursor = 0
    while (cursor < lines.length) {
      const current = lines[cursor] ?? ''
      if (current.trim().length === 0) {
        cursor++
        continue
      }
      const fence = Block.fence(current)
      if (fence !== null) {
        const content: string[] = []
        cursor++
        while (cursor < lines.length) {
          const line = lines[cursor] ?? ''
          cursor++
          const closingFence = /^([ \t]*)(`{3,})[ \t]*$/.exec(line)
          if (
            closingFence !== null && (closingFence[2] ?? '').length >= (fence[2] ?? '```').length
          ) {
            break
          }
          let spaceCount = 0
          while (
            spaceCount < line.length && spaceCount < (fence[1] ?? '').length &&
            (line[spaceCount] === ' ' || line[spaceCount] === '\t')
          ) {
            spaceCount++
          }
          content.push(line.slice(spaceCount))
        }
        blocks.push({
          type: 'codeblock',
          lang: (fence[3] ?? '').split(/[ \t]/, 1)[0] ?? '',
          code: content.length > 0 ? `${content.join('\n')}\n` : ''
        })
        continue
      }
      if (/^[ \t]*>(?:[ \t].*|$)/.test(current)) {
        const quoted: string[] = []
        while (cursor < lines.length && /^[ \t]*>(?:[ \t].*|$)/.test(lines[cursor] ?? '')) {
          quoted.push((lines[cursor] ?? '').replace(/^[ \t]*>[ \t]?/, ''))
          cursor++
        }
        blocks.push({ type: 'blockquote', children: Block.parse(quoted.join('\n'), depth + 1) })
        continue
      }
      const first = Block.list(current)
      if (first !== null) {
        const items: Types.ChatmarkItem[] = []
        const level = Block.indent(current)
        while (cursor < lines.length) {
          const line = lines[cursor] ?? ''
          if (Block.indent(line) !== level) {
            break
          }
          const match = Block.list(line)
          if (match === null || match.ordered !== first.ordered) {
            break
          }
          const buffer = [match.content]
          cursor++
          let minimum = Infinity
          const pending: Types.ChatmarkPendingLine[] = []
          while (cursor < lines.length) {
            const line = lines[cursor] ?? ''
            if (
              line.trim().length === 0 || Block.fence(line) !== null ||
              /^[ \t]*>(?:[ \t].*|$)/.test(line)
            ) {
              break
            }
            const cols = Block.indent(line)
            if (cols < level + 2) {
              break
            }
            const isMarker = Block.list(line) !== null
            if (isMarker && cols < minimum) {
              minimum = cols
            }
            pending.push({ line, cols, isMarker })
            cursor++
          }
          for (const item of pending) {
            let columns = 0
            let index = 0
            while (
              index < item.line.length && columns < (item.cols >= minimum ? minimum : level + 2)
            ) {
              columns += item.line[index] === '\t' ? 2 : 1
              index++
            }
            buffer.push(
              item.isMarker || item.cols >= minimum
                ? item.line.slice(index)
                : item.line.slice(index).replace(/^[ \t]+/, '')
            )
          }
          items.push({
            children: Block.parse(buffer.join('\n'), depth + 1).filter((node) =>
              node.type === 'paragraph' || node.type === 'list'
            )
          })
        }
        blocks.push({ type: 'list', ordered: first.ordered, start: first.start, items })
        continue
      }
      const paragraph: string[] = []
      while (cursor < lines.length) {
        const line = lines[cursor] ?? ''
        if (
          line.trim().length === 0 || Block.fence(line) !== null ||
          /^[ \t]*>(?:[ \t].*|$)/.test(line) || Block.list(line) !== null
        ) {
          break
        }
        paragraph.push(line.replace(/^[ \t]+/, ''))
        cursor++
      }
      blocks.push({ type: 'paragraph', children: Inline.parse(paragraph.join('\n')) })
    }
    return blocks
  }
}

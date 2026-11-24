import type * as Types from '@app/types.ts'

/**
 * Inline-level markdown parser.
 * @description Parses formatting, code, mentions, and links.
 */
export default class Inline {
  /**
   * Balance parentheses in path.
   * @description Removes trailing punctuation and unmatched brackets.
   * @param path - Input path to balance
   * @param minLen - Minimum length to preserve
   * @returns Balanced path string
   */
  static balanceBrackets(path: string, minLen = 1): string {
    let balanced = path
    let balanceDepth = 0
    for (const char of balanced) {
      if (char === '(') {
        balanceDepth++
      } else if (char === ')') {
        balanceDepth--
      }
    }
    while (balanced.length > minLen) {
      const stripped = balanced.replace(/[.,;:!?']+$/, '')
      if (stripped !== balanced) {
        balanced = stripped
      } else if (balanced.endsWith(')') && balanceDepth < 0) {
        balanced = balanced.slice(0, -1)
        balanceDepth++
      } else {
        break
      }
    }
    return balanced
  }

  /**
   * Parse inline markdown elements.
   * @description Extracts formatting spans, code, and links.
   * @param markdown - Input inline markdown
   * @returns Array of parsed inline nodes
   */
  static parse(markdown: string): Types.ChatmarkInline[] {
    const src = markdown.replace(/\n[ \t]*/g, '\n').replace(/(?<![ \t])[ \t]+$/, '')
    const segments: Types.ChatmarkInline[] = []
    const delimiters: Types.ChatmarkDelimiter[] = []
    let origin: Types.ChatmarkDelimiter | undefined
    let latest: Types.ChatmarkDelimiter | undefined
    let cursor = 0
    let backtickEnd = -1
    const backticks = new Map<number, number[]>()
    const check = (token: Types.ChatmarkToken, length = 1): boolean =>
      delimiters.some((delimiter) => delimiter.token === token && delimiter.length === length)
    while (cursor < src.length) {
      const char = src[cursor] ?? ''
      if (char === '\n') {
        const prev = segments[segments.length - 1]
        const hardBreak = prev?.type === 'text' && prev.value.endsWith('  ')
        if (prev?.type === 'text' && hardBreak) {
          prev.value = prev.value.replace(/(?<! ) +$/, '')
        }
        segments.push(hardBreak ? { type: 'break' } : { type: 'text', value: '\n' })
        cursor++
        continue
      }
      if (char === '\\') {
        const next = src[cursor + 1] ?? ''
        const escaped = next === '\n' || (next.length > 0 && /[!-/:-@[-`{-~]/.test(next))
        segments.push(
          next === '\n' ? { type: 'break' } : { type: 'text', value: escaped ? next : '\\' }
        )
        cursor += escaped ? 2 : 1
        continue
      }
      if (char === '`') {
        const length = Inline.series(src, cursor, '`').length
        if (cursor > backtickEnd) {
          backticks.clear()
          let scanPos = cursor + length
          while (scanPos < src.length && src[scanPos] !== '\n') {
            if (src[scanPos] === '`') {
              const runLength = Inline.series(src, scanPos, '`').length
              const existing = backticks.get(runLength)
              if (existing !== undefined) {
                existing.push(scanPos)
              } else {
                backticks.set(runLength, [scanPos])
              }
              scanPos += runLength
              continue
            }
            scanPos++
          }
          backtickEnd = scanPos
        }
        const closing = backticks.get(length)?.find((position) => position >= cursor + length)
        if (closing !== undefined) {
          segments.push({
            type: 'code',
            value: src.slice(cursor + length, closing).replace(/^ (?! +$)(.*) $/, '$1')
          })
          cursor = closing + length
        } else {
          segments.push({ type: 'text', value: '`'.repeat(length) })
          cursor += length
        }
        continue
      }
      if (char === '#') {
        if (cursor === 0 || /[\s([<{'"*_~,:;!?/@#]/.test(src[cursor - 1] ?? '')) {
          const buffer = src.slice(cursor, cursor + 85)
          let channelName = /^#([a-z][a-z0-9._-]*)/.exec(buffer)?.[1] ?? ''
          channelName = channelName.replace(/[._-]+$/, '')
          if (channelName.length >= 1 && channelName.length <= 80) {
            const trailing = buffer[1 + channelName.length] ?? ''
            if (!/[a-zA-Z0-9#]/.test(trailing)) {
              segments.push({ type: 'channel', value: channelName })
              cursor += 1 + channelName.length
              continue
            }
          }
        }
      }
      if (char === '/') {
        if (cursor === 0 || /[\s([<{'"*_~,:;!?@#]/.test(src[cursor - 1] ?? '')) {
          if (src[cursor - 1] !== ':') {
            const buffer = src.slice(cursor, cursor + 4096)
            const match = /^\/(?!\/)[a-zA-Z0-9._()\/-]+/.exec(buffer)
            if (match && match[0].length > 1 && match[0].length <= 4096) {
              const path = Inline.balanceBrackets(match[0], 1)
              if (path.length > 1) {
                segments.push({ type: 'filepath', value: path })
                cursor += path.length
                continue
              }
            }
          }
        }
      }
      if (char === '"') {
        const next = src[cursor + 1]
        if (
          next === '/' || (next !== undefined && /^[A-Z]$/.test(next) && src[cursor + 2] === ':')
        ) {
          const quoteEnd = src.indexOf('"', cursor + 1)
          if (quoteEnd !== -1) {
            const path = src.slice(cursor + 1, quoteEnd)
            if (path.length > 0 && path.length <= 4096) {
              segments.push({ type: 'filepath', value: path })
              cursor = quoteEnd + 1
              continue
            }
          }
        }
      }
      if (char === '@' || char === 'h' || char === 'H') {
        let match: Types.ChatmarkSlice | undefined
        if (cursor === 0 || /[\s([<{'"*_~,:;!?/]/.test(src[cursor - 1] ?? '')) {
          if (char === '@') {
            const buffer = src.slice(cursor, cursor + 40)
            let handle = /^@([a-z0-9._-]+)/.exec(buffer)?.[1] ?? ''
            if (handle.endsWith('.')) {
              handle = handle.slice(0, -1)
            }
            if (handle.endsWith('-')) {
              handle = handle.slice(0, -1)
            }
            let shift = 1
            if (/___$/.test(handle)) {
              if (check('_', 2)) {
                handle = handle.slice(0, -2)
                shift = 2
              } else if (check('_', 1)) {
                handle = handle.slice(0, -1)
              }
            } else if (/__(?!_)$/.test(handle)) {
              if (check('_', 2)) {
                handle = handle.slice(0, -2)
                shift = 2
              } else if (check('_', 1)) {
                handle = handle.slice(0, -1)
              }
            } else if (/(?<!_)_$/.test(handle) && check('_', 1)) {
              handle = handle.slice(0, -1)
            }
            if (handle.endsWith('.')) {
              handle = handle.slice(0, -1)
            }
            if (handle.endsWith('-')) {
              handle = handle.slice(0, -1)
            }
            const trailing = buffer[1 + handle.length] ?? ''
            const next = buffer[1 + handle.length + (trailing === '_' ? shift : 1)] ?? ''
            const opened = check('_', 1) || check('_', 2)
            const count = (symbol: string): number => handle.split(symbol).length - 1
            if (
              handle.length >= 3 && handle.length <= 35 &&
              !handle.startsWith('.') && !handle.startsWith('-') &&
              !handle.endsWith('.') && !handle.endsWith('-') &&
              count('.') <= 1 && count('_') <= 1 && count('-') <= 3 &&
              !/[a-zA-Z0-9@]/.test(trailing) &&
              !(trailing === '.' && (/[a-zA-Z0-9@.]/.test(next) || (next === '_' && !opened))) &&
              !(trailing === '_' && (/[a-zA-Z0-9@_]/.test(next) || (next === '.' && !opened)))
            ) {
              match = { value: handle, limit: cursor + 1 + handle.length }
            }
          } else {
            let target =
              /^https?:\/\/[^\s<>"{}|\\^`\p{Cc}]+/iu.exec(src.slice(cursor, cursor + 2080))?.[0] ??
                ''
            if (target.length > 0) {
              let roundCount = 0
              let squareCount = 0
              for (const symbol of target) {
                if (symbol === '(') {
                  roundCount++
                } else if (symbol === ')') {
                  roundCount--
                } else if (symbol === '[') {
                  squareCount++
                } else if (symbol === ']') {
                  squareCount--
                }
              }
              while (target.length > 0) {
                const stripped = target.replace(/(?:&[a-zA-Z][a-zA-Z0-9]*;|[?!.,:;'])+$/, '')
                if (stripped !== target) {
                  target = stripped
                } else if (target.endsWith(')') && roundCount < 0) {
                  target = target.slice(0, -1)
                  roundCount++
                } else if (target.endsWith(']') && squareCount < 0) {
                  target = target.slice(0, -1)
                  squareCount++
                } else if (/(?<!\*)\*\*$/.test(target) && check('*', 2)) {
                  target = target.slice(0, -2)
                } else if (/(?<!\*)\*$/.test(target) && check('*')) {
                  target = target.slice(0, -1)
                } else if (/(?<!_)__$/.test(target) && check('_', 2)) {
                  target = target.slice(0, -2)
                } else if (/(?<!_)_$/.test(target) && check('_')) {
                  target = target.slice(0, -1)
                } else if (/(?<!~)~~$/.test(target) && check('~', 2)) {
                  target = target.slice(0, -2)
                } else if (/(?<!~)~$/.test(target) && check('~')) {
                  target = target.slice(0, -1)
                } else {
                  break
                }
              }
              const parsed = target.length <= 2048
                ? /^https?:\/\/(?:\[([0-9a-fA-F:]+)\]|([a-zA-Z0-9-\u00a0-\uffff.]+))(?::(\d{1,5}))?(?:[/?#][^\s]*)?$/i
                  .exec(target)
                : null
              if (
                parsed !== null &&
                (parsed[3] === undefined
                  ? true
                  : Number.parseInt(parsed[3], 10) >= 1 && Number.parseInt(parsed[3], 10) <= 65535)
              ) {
                if (parsed[1] !== undefined) {
                  const parts = parsed[1].split('::')
                  const groups = parts.flatMap((section) =>
                    section.length > 0 ? section.split(':') : []
                  )
                  if (
                    !parsed[1].includes(':::') && !/^:(?!:)|(?<!:):$/.test(parsed[1]) &&
                    parts.length <= 2 && groups.every((group) =>
                      /^[0-9a-fA-F]{1,4}$/.test(group)
                    ) &&
                    (parts.length === 2 ? groups.length < 8 : groups.length === 8)
                  ) {
                    match = { value: target, limit: cursor + target.length }
                  }
                } else {
                  const domain = parsed[2] ?? ''
                  if (
                    domain.length > 0 && domain.length <= 253 &&
                    domain.split('.').every((label) =>
                      label.length > 0 && label.length <= 63 && !label.startsWith('-') &&
                      !label.endsWith('-')
                    )
                  ) {
                    match = { value: target, limit: cursor + target.length }
                  }
                }
              }
            }
          }
        }
        if (match !== undefined) {
          segments.push(
            char === '@' ? { type: 'mention', value: match.value } : {
              type: 'autolink',
              href: match.value.toWellFormed().replace(
                /(?!%[0-9A-Fa-f]{2})[^0-9A-Za-z;,/?:@&=+$\-_.!~*'()#[\]]/gu,
                encodeURIComponent
              ),
              text: match.value
            }
          )
          cursor = match.limit
          continue
        }
      }
      if (char === '*' || char === '_' || char === '~') {
        const run = Inline.series(src, cursor, char)
        const before = src[cursor - 1] ?? ' '
        const after = src[cursor + run.length] ?? ' '
        const leading = /[!-/:-@[-`{-~\p{P}\p{S}]/u.test(before)
        const trailing = /[!-/:-@[-`{-~\p{P}\p{S}]/u.test(after)
        const opens = !/\s/.test(after) && (!trailing || /\s/.test(before) || leading)
        const closes = !/\s/.test(before) && (!leading || /\s/.test(after) || trailing)
        if (run.length > 2 || (!opens && !closes)) {
          segments.push({ type: 'text', value: run })
          cursor += run.length
          continue
        }
        const delimiter: Types.ChatmarkDelimiter = {
          token: char as Types.ChatmarkToken,
          entry: segments.length,
          length: run.length,
          opens: char === '_'
            ? (delimiters.some((d) => d.token === '_' && d.length !== run.length)
              ? opens
              : opens && (!closes || leading))
            : opens,
          closes: char === '_'
            ? (delimiters.some((d) => d.token === '_' && d.length !== run.length)
              ? closes
              : closes && (!opens || trailing))
            : closes,
          prior: latest,
          after: undefined
        }
        segments.push({ type: 'text', value: run })
        let matched = false
        if (delimiter.closes) {
          for (let index = delimiters.length - 1; index >= 0; index--) {
            if (
              delimiters[index]?.token === delimiter.token &&
              delimiters[index]?.length === delimiter.length
            ) {
              delimiters.length = index
              matched = true
              break
            }
          }
        }
        if (!matched && delimiter.opens) {
          delimiters.push(delimiter)
        }
        if (latest) {
          latest.after = delimiter
        } else {
          origin = delimiter
        }
        latest = delimiter
        cursor += run.length
        continue
      }
      if (/^[A-Z]$/.test(char)) {
        const next = src[cursor + 1]
        if (next === ':' && (src[cursor + 2] === '\\' || src[cursor + 2] === '/')) {
          if (cursor === 0 || /[\s([<{'"*_~,:;!?@#]/.test(src[cursor - 1] ?? '')) {
            const start = cursor
            const buffer = src.slice(start, start + 4096)
            const pathMatch = /^[A-Z]:[\/\\][a-zA-Z0-9._()\/\\-]+/.exec(buffer)
            if (pathMatch && pathMatch[0].length <= 4096) {
              const path = Inline.balanceBrackets(pathMatch[0], 3)
              segments.push({ type: 'filepath', value: path })
              cursor = start + path.length
              continue
            }
          }
        }
      }
      let advance = cursor + 1
      while (advance < src.length) {
        const symbol = src[advance] ?? ''
        if ('\\`*_~@hH#/"\n'.includes(symbol)) {
          break
        }
        if (
          /^[A-Z]$/.test(symbol) && advance + 2 < src.length &&
          src[advance + 1] === ':' &&
          (src[advance + 2] === '/' || src[advance + 2] === '\\') &&
          (advance === 0 || /[\s([<{'"*_~,:;!?@#]/.test(src[advance - 1] ?? ''))
        ) {
          break
        }
        advance++
      }
      segments.push({ type: 'text', value: src.slice(cursor, advance) })
      cursor = advance
    }
    const wrappers = new Map<number, Types.ChatmarkWrapper>()
    const bottoms = new Map<string, Types.ChatmarkDelimiter | undefined>()
    for (let closer = origin; closer !== undefined; closer = closer.after) {
      if (!closer.closes || closer.length === 0) {
        continue
      }
      const bottom = bottoms.get(`${closer.token}${closer.length}`)
      let opener = closer.prior
      while (
        opener !== undefined && opener !== bottom &&
        !(opener.opens && opener.length === closer.length && opener.token === closer.token)
      ) {
        opener = opener.prior
      }
      if (opener === undefined || opener === bottom) {
        if (!closer.opens) {
          bottoms.set(`${closer.token}${closer.length}`, closer.prior)
        }
        continue
      }
      for (const element of [segments[opener.entry], segments[closer.entry]]) {
        if (element?.type === 'text') {
          element.value = ''
        }
      }
      opener.length = 0
      closer.length = 0
      wrappers.set(opener.entry, {
        type: closer.token === '*' ? 'strong' : closer.token === '_' ? 'emphasis' : 'strike',
        finish: closer.entry
      })
      for (let inner = opener.after; inner !== undefined && inner !== closer; inner = inner.after) {
        inner.length = 0
      }
      if (opener.prior !== undefined) {
        opener.prior.after = closer.after
      } else {
        origin = closer.after
      }
      if (closer.after !== undefined) {
        closer.after.prior = opener.prior
      }
    }
    const stack: Types.ChatmarkStackFrame[] = [
      { children: [], finish: segments.length }
    ]
    for (let index = 0; index < segments.length; index++) {
      while (stack.length > 1 && stack[stack.length - 1]?.finish === index) {
        stack.pop()
      }
      const wrapper = wrappers.get(index)
      if (wrapper !== undefined) {
        const children: Types.ChatmarkInline[] = []
        stack[stack.length - 1]?.children.push({ type: wrapper.type, children })
        stack.push({ children, finish: wrapper.finish })
        continue
      }
      const segment = segments[index]!
      if (segment.type !== 'text' || segment.value.length > 0) {
        const current = stack[stack.length - 1]!.children
        const prev = current[current.length - 1]
        if (segment.type === 'text' && prev?.type === 'text') {
          prev.value += segment.value
        } else {
          current.push(segment)
        }
      }
    }
    return stack[0]!.children
  }

  /**
   * Extract consecutive character run.
   * @description Returns string of matching characters from position.
   * @param input - Source string to scan
   * @param position - Starting index position
   * @param character - Character to match
   * @returns Consecutive matching characters
   */
  static series(input: string, position: number, character: string): string {
    let endPos = position
    while (endPos < input.length && input[endPos] === character) {
      endPos++
    }
    return input.slice(position, endPos)
  }
}

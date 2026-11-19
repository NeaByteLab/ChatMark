import type * as Types from '@app/types.ts'
import Block from '@app/block.ts'
import Render from '@app/render.ts'

/**
 * Main ChatMark parser class.
 * @description Provides parsing and HTML rendering methods.
 */
export default class Chatmark {
  /**
   * Parse markup to HTML.
   * @description Converts chat markup string to HTML output.
   * @param source - Chat markup to render
   * @returns Rendered HTML string
   */
  static html(source: string): string {
    return Chatmark.parse(source)
      .children.map((block) => Render.block(block))
      .join('\n')
  }

  /**
   * Parse markup to AST.
   * @description Converts chat markup string to document AST.
   * @param source - Chat markup to parse
   * @returns Parsed document node
   */
  static parse(source: string): Types.ChatmarkDocument {
    return { type: 'document', children: Block.parse(source) }
  }
}

/** Re-export all public type definitions */
export type * from '@app/types.ts'

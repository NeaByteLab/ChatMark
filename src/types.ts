/** Delimiter tracking for formatting spans */
export interface ChatmarkDelimiter {
  /** Token character type */
  token: ChatmarkToken
  /** Index in segments array */
  entry: number
  /** Run length of delimiter */
  length: number
  /** True if can open span */
  opens: boolean
  /** True if can close span */
  closes: boolean
  /** Previous delimiter in chain */
  prior: ChatmarkDelimiter | undefined
  /** Next delimiter in chain */
  after: ChatmarkDelimiter | undefined
}

/** Root document node */
export interface ChatmarkDocument {
  /** Document type identifier */
  type: 'document'
  /** Parsed block children */
  children: ChatmarkBlock[]
}

/** List item container */
export interface ChatmarkItem {
  /** Item content nodes */
  children: Array<ChatmarkParagraph | ChatmarkListBlock>
}

/** List marker metadata */
export interface ChatmarkList {
  /** True if ordered list */
  ordered: boolean
  /** Starting number */
  start: number
  /** Item content text */
  content: string
}

/** List block node */
export interface ChatmarkListBlock {
  /** List type identifier */
  type: 'list'
  /** True if ordered list */
  ordered: boolean
  /** Starting number */
  start: number
  /** List item nodes */
  items: ChatmarkItem[]
}

/** Paragraph block node */
export interface ChatmarkParagraph {
  /** Paragraph type identifier */
  type: 'paragraph'
  /** Inline content nodes */
  children: ChatmarkInline[]
}

/** Pending line in list parsing */
export interface ChatmarkPendingLine {
  /** Raw line text */
  line: string
  /** Indentation columns */
  cols: number
  /** True if list marker */
  isMarker: boolean
}

/** Match result slice */
export interface ChatmarkSlice {
  /** Matched value string */
  value: string
  /** End position index */
  limit: number
}

/** Stack frame for nesting */
export interface ChatmarkStackFrame {
  /** Child inline nodes */
  children: ChatmarkInline[]
  /** Closing position index */
  finish: number
}

/** Wrapper type mapping */
export interface ChatmarkWrapper {
  /** Wrapper span type */
  type: 'strong' | 'emphasis' | 'strike'
  /** Closing position index */
  finish: number
}

/** Union of all block node types */
export type ChatmarkBlock =
  | ChatmarkParagraph
  | {
    /** Blockquote type identifier */
    type: 'blockquote'
    /** Nested block children */
    children: ChatmarkBlock[]
  }
  | {
    /** Codeblock type identifier */
    type: 'codeblock'
    /** Language identifier */
    lang: string
    /** Code content string */
    code: string
  }
  | ChatmarkListBlock

/** Union of all inline node types */
export type ChatmarkInline =
  | {
    /** Text type identifier */
    type: 'text'
    /** Text content string */
    value: string
  }
  | {
    /** Mention type identifier */
    type: 'mention'
    /** Mention handle value */
    value: string
  }
  | {
    /** Channel type identifier */
    type: 'channel'
    /** Channel name value */
    value: string
  }
  | {
    /** Filepath type identifier */
    type: 'filepath'
    /** File path value */
    value: string
  }
  | {
    /** Strong type identifier */
    type: 'strong'
    /** Bold content nodes */
    children: ChatmarkInline[]
  }
  | {
    /** Emphasis type identifier */
    type: 'emphasis'
    /** Italic content nodes */
    children: ChatmarkInline[]
  }
  | {
    /** Strike type identifier */
    type: 'strike'
    /** Strikethrough content nodes */
    children: ChatmarkInline[]
  }
  | {
    /** Code type identifier */
    type: 'code'
    /** Code content string */
    value: string
  }
  | {
    /** Autolink type identifier */
    type: 'autolink'
    /** Link target URL */
    href: string
    /** Link display text */
    text: string
  }
  | {
    /** Break type identifier */
    type: 'break'
  }

/** Token character type union */
export type ChatmarkToken = '*' | '_' | '~'

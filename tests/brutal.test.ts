import * as Assert from '@std/assert'
import Chatmark from '@app/index.ts'

Deno.test('brutal - channel mentions', () => {
  Assert.assertEquals(
    Chatmark.html('Post in #general'),
    '<p>Post in <span class="chatmark-channel" data-channel="general">#general</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('#a'),
    '<p><span class="chatmark-channel" data-channel="a">#a</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('#dev-team'),
    '<p><span class="chatmark-channel" data-channel="dev-team">#dev-team</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('#bug.reports'),
    '<p><span class="chatmark-channel" data-channel="bug.reports">#bug.reports</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('#feature_requests'),
    '<p><span class="chatmark-channel" data-channel="feature_requests">#feature_requests</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('See #bug-reports and #feature-requests'),
    '<p>See <span class="chatmark-channel" data-channel="bug-reports">#bug-reports</span> and <span class="chatmark-channel" data-channel="feature-requests">#feature-requests</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('#123invalid'),
    '<p>#123invalid</p>'
  )
  Assert.assertEquals(
    Chatmark.html('#'),
    '<p>#</p>'
  )
  Assert.assertEquals(
    Chatmark.html('# very-long-channel-name-here'),
    '<p># very-long-channel-name-here</p>'
  )
})

Deno.test('brutal - complex nested syntax and indentation', () => {
  const input = [
    '- *bold*',
    '  - _italic_',
    '    - ~strike~',
    '      - `code`',
    '        - **nested**',
    '  1. 1st',
    '     2. 2nd',
    '        3. 3rd',
    '  > quoted',
    '  > > _nested quote_',
    '  > - list in quote',
    '    - nested list in quote'
  ].join('\n')
  const html = Chatmark.html(input)
  Assert.assertStringIncludes(html, '<strong>bold</strong>')
  Assert.assertStringIncludes(html, '<em>italic</em>')
  Assert.assertStringIncludes(html, '<del>strike</del>')
  Assert.assertStringIncludes(html, '<code>code</code>')
  Assert.assertStringIncludes(html, '<strong>nested</strong>')
  Assert.assertStringIncludes(
    html,
    '<li>1st\n<ol start="2">\n<li>2nd\n<ol start="3">\n<li>3rd</li>'
  )
  Assert.assertStringIncludes(
    html,
    '<blockquote>\n<p>quoted</p>\n<blockquote>\n<p><em>nested quote</em></p>\n</blockquote>'
  )
  Assert.assertStringIncludes(html, '<ul>\n<li>list in quote</li>\n</ul>')
})

Deno.test('brutal - file paths', () => {
  Assert.assertEquals(
    Chatmark.html('/home/user/file.ts'),
    '<p><span class="chatmark-filepath" data-filepath="/home/user/file.ts">/home/user/file.ts</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('/tmp/test-file.go'),
    '<p><span class="chatmark-filepath" data-filepath="/tmp/test-file.go">/tmp/test-file.go</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('/path/to/file_with_underscores.ts'),
    '<p><span class="chatmark-filepath" data-filepath="/path/to/file_with_underscores.ts">/path/to/file_with_underscores.ts</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('/path/to/file(1).ts'),
    '<p><span class="chatmark-filepath" data-filepath="/path/to/file(1).ts">/path/to/file(1).ts</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('Check /usr/local/bin/script.sh'),
    '<p>Check <span class="chatmark-filepath" data-filepath="/usr/local/bin/script.sh">/usr/local/bin/script.sh</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('"/Users/neb/Downloads/file (1).ts"'),
    '<p><span class="chatmark-filepath" data-filepath="/Users/neb/Downloads/file (1).ts">/Users/neb/Downloads/file (1).ts</span></p>'
  )
})

Deno.test('brutal - mention with dash', () => {
  Assert.assertEquals(
    Chatmark.html('@skill-name'),
    '<p><span class="chatmark-mention" data-mention="skill-name">@skill-name</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('@my-skill-v2'),
    '<p><span class="chatmark-mention" data-mention="my-skill-v2">@my-skill-v2</span></p>'
  )
})

Deno.test('brutal - mixed syntax combinations', () => {
  Assert.assertEquals(
    Chatmark.html('*#channel* and _@mention_'),
    '<p><strong><span class="chatmark-channel" data-channel="channel">#channel</span></strong> and <em><span class="chatmark-mention" data-mention="mention">@mention</span></em></p>'
  )
  Assert.assertEquals(
    Chatmark.html('~#dev-team~ and `@skill-name`'),
    '<p><del><span class="chatmark-channel" data-channel="dev-team">#dev-team</span></del> and <code>@skill-name</code></p>'
  )
  Assert.assertEquals(
    Chatmark.html('/home/user/file.ts and #general'),
    '<p><span class="chatmark-filepath" data-filepath="/home/user/file.ts">/home/user/file.ts</span> and <span class="chatmark-channel" data-channel="general">#general</span></p>'
  )
  Assert.assertEquals(
    Chatmark.html('**https://example.com/path** and /file.ts'),
    '<p><strong><a href="https://example.com/path">https://example.com/path</a></strong> and <span class="chatmark-filepath" data-filepath="/file.ts">/file.ts</span></p>'
  )
})

Deno.test('brutal - mixed syntax conflict', () => {
  const input =
    '_*~@alice.bob~*_ and *__@bob__* and (**_~~https://example.com:8080/a(b)[c]_d*e~f~~_**)'
  const html = Chatmark.html(input)
  Assert.assertStringIncludes(
    html,
    '<em><strong><del><span class="chatmark-mention" data-mention="alice.bob">@alice.bob</span></del></strong></em>'
  )
  Assert.assertStringIncludes(
    html,
    '<strong><em><span class="chatmark-mention" data-mention="bob">@bob</span></em></strong>'
  )
  Assert.assertStringIncludes(
    html,
    '(<strong><em><del><a href="https://example.com:8080/a(b)[c]_d*e~f">https://example.com:8080/a(b)[c]_d*e~f</a></del></em></strong>)'
  )
})

Deno.test('brutal - multi-style indentation and mixed tabs/spaces', () => {
  Assert.assertEquals(
    Chatmark.html('  - a\n    - b\n      - c\n  - d'),
    '<ul>\n<li>a\n<ul>\n<li>b\n<ul>\n<li>c</li>\n</ul></li>\n</ul></li>\n<li>d</li>\n</ul>'
  )
  Assert.assertEquals(
    Chatmark.html('10. first\n    - sub 1\n        1. sub sub 1\n    - sub 2\n11. second'),
    '<ol start="10">\n<li>first\n<ul>\n<li>sub 1\n<ol>\n<li>sub sub 1</li>\n</ol></li>\n<li>sub 2</li>\n</ul></li>\n<li>second</li>\n</ol>'
  )
  Assert.assertEquals(
    Chatmark.html('- a\n\t- b\n\t\t- c\n  \t- d'),
    '<ul>\n<li>a\n<ul>\n<li>b\n<ul>\n<li>c</li>\n<li>d</li>\n</ul></li>\n</ul></li>\n</ul>'
  )
  Assert.assertEquals(
    Chatmark.html('    - a\n        - b\n            - c\n    - d'),
    '<ul>\n<li>a\n<ul>\n<li>b\n<ul>\n<li>c</li>\n</ul></li>\n</ul></li>\n<li>d</li>\n</ul>'
  )
  Assert.assertEquals(
    Chatmark.html('\t- a\n\t\t- b\n\t\t\t- c\n\t- d'),
    '<ul>\n<li>a\n<ul>\n<li>b\n<ul>\n<li>c</li>\n</ul></li>\n</ul></li>\n<li>d</li>\n</ul>'
  )
  Assert.assertEquals(
    Chatmark.html('    > quoted\n    > > nested\n    ```ts\n    const x = 1\n    ```'),
    '<blockquote>\n<p>quoted</p>\n<blockquote>\n<p>nested</p>\n</blockquote>\n</blockquote>\n<pre><code class="chatmark-codeblock-ts">const x = 1\n</code></pre>'
  )
  Assert.assertEquals(
    Chatmark.html('_@alice__ and __@alice___ and __@alice_bob__'),
    '<p><em><span class="chatmark-mention" data-mention="alice_">@alice_</span></em> and ' +
      '<em><span class="chatmark-mention" data-mention="alice_">@alice_</span></em> and ' +
      '<em><span class="chatmark-mention" data-mention="alice_bob">@alice_bob</span></em></p>'
  )
  Assert.assertEquals(
    Chatmark.html('(*_~https://[2001:db8:85a3::8a2e:370:7334]:65535/path(1)[2]?a=1&b=2#sec~_*)'),
    '<p>(<strong><em><del><a href="https://[2001:db8:85a3::8a2e:370:7334]:65535/path(1)[2]?a=1&amp;b=2#sec">' +
      'https://[2001:db8:85a3::8a2e:370:7334]:65535/path(1)[2]?a=1&amp;b=2#sec</a></del></em></strong>)</p>'
  )
  Assert.assertEquals(
    Chatmark.html(
      Array.from({ length: 100 }, (_, index) => '  '.repeat(index) + '- item').join('\n')
    ).startsWith('<ul>\n<li>item\n<ul>'),
    true
  )
})

Deno.test('brutal - performance and deep nesting edge cases', () => {
  Assert.assertEquals(Chatmark.html('*a '.repeat(5000) + 'x' + ' a*'.repeat(5000)).length, 105008)
  Assert.assertEquals(
    Chatmark.html(
      Array.from({ length: 100 }, () => 'https://example.com/' + '.'.repeat(2000)).join(' ')
    ).includes('<a href="https://example.com/">'),
    true
  )
  Assert.assertEquals(Chatmark.html('> '.repeat(100) + 'deep').startsWith('<blockquote>'), true)
})

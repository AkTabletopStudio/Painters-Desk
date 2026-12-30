#!/usr/bin/env python3
"""Text on the accent colour (--yel) must be readable in every theme. Each theme sets --yel and, where the dark
default fails, --on-yel. This checks two things and exits 1 on either:
  1. every theme's --on-yel on --yel reaches WCAG AA (4.5:1);
  2. no CSS rule that paints background:var(--yel) hard-codes its text colour (it must use var(--on-yel)).
Run from the repo root: python3 tools/check_contrast.py   (--fix rewrites the hard-coded colours in place)."""
import re, sys

FILES = ['index.html', 'account.js', 'worker/seo.js']
DARK = '#1b1b1b'


def lum(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4 for v in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]


def ratio(a, b):
    a, b = lum(a), lum(b)
    return (max(a, b) + .05) / (min(a, b) + .05)


# A declaration block (or inline style) that sets background:var(--yel) and a literal text colour.
RULE = re.compile(r'(\{|style=")([^{}"]*?)(\}|")')
HARD = re.compile(r'(?<![-\w])color:(#[0-9a-fA-F]{3,6})')


def main(fix):
    bad = 0
    src = open('index.html').read()
    for m in re.finditer(r'(:root[^{]*)\{([^}]*--yel:(#[0-9a-fA-F]{3,6})[^}]*)\}', src):
        on = re.search(r'--on-yel:(#[0-9a-fA-F]{3,6})', m.group(2))
        on = on.group(1) if on else DARK
        r = ratio(m.group(3), on)
        if r < 4.5:
            bad += 1
            print(f'index.html: {m.group(1).strip()} text {on} on --yel {m.group(3)} is {r:.2f}:1, needs 4.5')
    for f in FILES:
        text = open(f).read()

        def sub(m):
            nonlocal bad
            body = m.group(2)
            if not re.search(r'background(-color)?:var\(--yel\)', body) or not HARD.search(body):
                return m.group(0)
            if not fix:
                bad += 1
                print(f'{f}: hard-coded text colour on var(--yel): {body[:90]}')
                return m.group(0)
            return m.group(1) + HARD.sub('color:var(--on-yel)', body) + m.group(3)

        out = RULE.sub(sub, text)
        if fix and out != text:
            open(f, 'w').write(out)
    if bad:
        print(f'{bad} problem(s)')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main('--fix' in sys.argv))

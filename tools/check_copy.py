#!/usr/bin/env python3
"""Flag site wording that should not ship: leftover chart-match claims (chart ✓ matches were removed in PR #282)
and stock AI phrasing. Scans the user-facing files; the What's new changelog entries in index.html are history
and are skipped. Run from the repo root: python3 tools/check_copy.py  (exit 1 when anything is found)."""
import glob, re, sys

FILES = ['index.html', 'app.js', 'account.js', 'palettes.js', 'scan.js', 'privacy.html', 'terms.html'] + sorted(glob.glob('worker/*.js'))

# Matches are by swatch colour only. Army Painter's charts still link renamed paints (MT sources L/w/G), so
# 'Fanatic conversion chart lists X as its replacement' and 'same paint under two names' stay allowed.
CHART = r"published (conversion )?charts? (lists?|are ticked)|chart equivalents|equivalents marked|listed as equivalents|chart('s)? (pick|tick|match(es)?|pairs?)\b|✓ (chart|=)|Herrick|Comparison Chart 2024|equivalence table \(2021\)|conversion chart matches|estimates and conversion charts"

AI = (r"\b(delve|delving|seamless(ly)?|effortless(ly)?|elevate|unlock|unleash|empower|leverag(e|es|ing)|utili[sz]e|"
      r"robust|comprehensive|curated|tailored|vibrant community|pivotal|crucial|testament|underscore|showcas(e|ing) your|"
      r"game[- ]changer|next level|look no further|whether you're|dive (in|into)|journey|realm|tapestry|treasure trove|"
      r"bring (it|them|your \w+) to life|come to life|in no time|at your fingertips|say goodbye|elevat(e|ing)|"
      r"stunning|breathtaking|perfect for (any|every)|we've got you covered|serves as|stands as|boasts|"
      r"it'?s (important|worth) (to note|noting)|not just (a|an|the)\b[^.]{0,60}\bbut\b|"
      r"ultimate|hassle[- ]free|one-stop|must-have|all in one place|happy painting)\b")

# Product names and the owner's own story that trip the word list.
ALLOW = ("closer than the chart's pick", 'this chart matches by colour', 'the underscore', 'Ultimate', 'of the Realm', "'Unlock'", 'my painting journey', 'would unlock')

def skip(f, line):
    return f == 'index.html' and '<li data-a=' in line  # changelog history

def main():
    hits = 0
    for name, pat in (('chart-match', CHART), ('ai-phrase', AI)):
        rx = re.compile(pat, re.I)
        for f in FILES:
            for n, line in enumerate(open(f, encoding='utf8'), 1):
                if skip(f, line) or line.lstrip().startswith('//'):
                    continue
                for m in rx.finditer(line):
                    if any(a in line[max(0, m.start() - 30):m.end() + 30] for a in ALLOW):
                        continue
                    s = max(0, m.start() - 70)
                    print(f'{name} {f}:{n}: ...{line[s:m.end() + 70].strip()}...')
                    hits += 1
    return 1 if hits else 0

if __name__ == '__main__':
    sys.exit(main())

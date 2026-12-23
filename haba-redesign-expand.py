#!/usr/bin/env python3
"""Generate haba-redesign.css from haba-redesign.src.css.

The generated file repeats a harmless specificity booster on every selector
(`:not(#haba-no)` x4) so the redesign reliably wins the cascade against the
legacy inline skins in index.html. Edit the .src.css file, then run:

    python3 haba-redesign-expand.py
"""
import re
import os
import sys

import tinycss2
from tinycss2.ast import QualifiedRule, AtRule, Declaration

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'haba-redesign.src.css')
OUT = os.path.join(HERE, 'haba-redesign.css')

BOOST = ':not(#haba-no):not(#haba-no):not(#haba-no):not(#haba-no)'


def boost_sel(prelude):
    parts, depth, cur = [], 0, ''
    for ch in prelude:
        if ch in '([':
            depth += 1
        elif ch in ')]':
            depth -= 1
        if ch == ',' and depth == 0:
            parts.append(cur)
            cur = ''
        else:
            cur += ch
    parts.append(cur)
    out = []
    for p in parts:
        p = p.strip()
        if not p:
            continue
        if p.startswith(':root'):
            p = ':root' + BOOST + p[5:].lstrip()
        else:
            m = re.match(r'^(html|body)(?=$|[\s.#\[:*,>~+])', p)
            if m:
                p = m.group(1) + BOOST + p[m.end():]
            else:
                p = 'html ' + BOOST + ' ' + p
        out.append(p)
    return ', '.join(out)


def process(rules):
    for r in rules:
        if isinstance(r, AtRule):
            if r.lower_at_keyword == 'media' and r.content:
                inner = tinycss2.parse_rule_list(r.content, skip_comments=True,
                                                 skip_whitespace=True)
                process(inner)
                r.content = tinycss2.parse_component_value_list(tinycss2.serialize(inner))
        elif isinstance(r, QualifiedRule):
            r.prelude = tinycss2.parse_component_value_list(
                boost_sel(tinycss2.serialize(r.prelude)))
            decls = tinycss2.parse_declaration_list(r.content, skip_comments=False,
                                                    skip_whitespace=False)
            for d in decls:
                if isinstance(d, Declaration):
                    d.important = True
            r.content = tinycss2.parse_component_value_list(tinycss2.serialize(decls))


def main():
    src = open(SRC).read()
    rules = tinycss2.parse_stylesheet(src, skip_comments=True, skip_whitespace=True)
    process(rules)
    open(OUT, 'w').write(tinycss2.serialize(rules))
    print('wrote %s (%d bytes)' % (OUT, os.path.getsize(OUT)))


if __name__ == '__main__':
    sys.exit(main())

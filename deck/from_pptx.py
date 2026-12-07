"""Reads a .pptx (e.g. the weekly deck downloaded from Google Slides as PowerPoint) into the normalised deck JSON
that deck/extract.py reads: {"source": name, "slides": [[{"text": ...} | {"table": [[...]]}, ...], ...]}.

  python3 -I deck/from_pptx.py deck.pptx deck.json
"""
import json, os, re, sys, zipfile
import xml.etree.ElementTree as ET

NS = {'p': 'http://schemas.openxmlformats.org/presentationml/2006/main',
      'a': 'http://schemas.openxmlformats.org/drawingml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'rel': 'http://schemas.openxmlformats.org/package/2006/relationships'}


def para_text(el):
    lines = [''.join(t.text or '' for t in p.iter(f'{{{NS["a"]}}}t')) for p in el.iter(f'{{{NS["a"]}}}p')]
    return '\n'.join(l for l in lines).strip()


def walk(tree, out):
    for el in tree:
        tag = el.tag.split('}')[1]
        if tag == 'sp':
            body = el.find('p:txBody', NS)
            if body is not None:
                t = para_text(body)
                if t: out.append({'text': t})
        elif tag == 'graphicFrame':
            tbl = el.find('.//a:tbl', NS)
            if tbl is not None:
                out.append({'table': [[para_text(tc) for tc in tr.findall('a:tc', NS)] for tr in tbl.findall('a:tr', NS)]})
        elif tag == 'grpSp':
            walk(el, out)


def main(src, dst):
    z = zipfile.ZipFile(src)
    pres = ET.fromstring(z.read('ppt/presentation.xml'))
    rels = {r.get('Id'): r.get('Target') for r in ET.fromstring(z.read('ppt/_rels/presentation.xml.rels'))}
    slides = []
    for sid in pres.find('p:sldIdLst', NS):
        target = rels[sid.get(f'{{{NS["r"]}}}id')]
        root = ET.fromstring(z.read('ppt/' + target.lstrip('/').replace('ppt/', '')))
        out = []
        walk(root.find('p:cSld/p:spTree', NS), out)
        slides.append(out)
    name = re.sub(r'\.pptx$', '', os.path.basename(src))
    json.dump({'source': name, 'slides': slides}, open(dst, 'w'), indent=1, ensure_ascii=False)
    print(f'{src}: {len(slides)} slides')


if __name__ == '__main__':
    main(*sys.argv[1:3])

# -*- coding: utf-8 -*-
"""Package the 26 delivered cues plus credits/manifest into one zip."""
import os, zipfile
from render import ORDER, OUT_DIR, REPO

NAME = '红线之上_原创配乐_26首.zip'
ROOT = '红线之上_原创配乐'


def main():
    out = os.path.join(REPO, NAME)
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for tid in ORDER:
            p = os.path.join(OUT_DIR, tid + '.mp3')
            assert os.path.exists(p), p
            z.write(p, ROOT + '/' + tid + '.mp3', compress_type=zipfile.ZIP_STORED)
        for f in ('CREDITS.md', 'manifest.json'):
            p = os.path.join(OUT_DIR, f)
            assert os.path.exists(p), p
            z.write(p, ROOT + '/' + f, compress_type=zipfile.ZIP_DEFLATED)
    print(out, os.path.getsize(out), 'bytes')
    with zipfile.ZipFile(out) as z:
        print('entries', len(z.namelist()))
        print('\n'.join(z.namelist()[:5]) + '\n...')


if __name__ == '__main__':
    main()
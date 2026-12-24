"""Build every fighter: python3 build_fighters.py <out_dir> [id...]"""
from tailor import *
import roster
if __name__ == '__main__':
    out = sys.argv[1]; ids = sys.argv[2:] or list(roster.F); os.makedirs(out, exist_ok=True)
    if len(ids) > 3:   # fan out across cores
        ps = [subprocess.Popen([sys.executable, __file__, out, *ids[i::4]]) for i in range(4)]; sys.exit(max(p.wait() for p in ps))
    if not os.path.exists(f'{out}/hair.webp'): strand_atlas(f'{out}/hair.webp')
    for i in ids:
        try: ch, info = roster.F[i](); export(ch, i, out, info)
        except Exception: import traceback; print('FAILED', i); traceback.print_exc()

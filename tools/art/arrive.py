# Cuts Quinn's own drawing (Hyde Park, black version) into the parts that move in the loading picture.
# Everything here is Quinn's ink: distance to the edge of the ink is stored instead of black and white, so the lines stay sharp at any size.
#
# Only needed when the loading picture itself changes. The two results are already in src/art/.
#   python3 tools/art/arrive.py        (needs: pip install numpy pillow scipy scikit-image)
# The drawings it reads (m7, m8, m88.png) are not in the repository. They are in local-only/art-source/ on Quinn's computer.
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = sys.argv[1] if len(sys.argv) > 1 else ROOT / 'local-only' / 'art-source'
ART = ROOT / 'src' / 'art'
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from skimage.graph import MCP_Geometric

S = 0.42          # of the original size
R = 11.0          # how far from an edge the distance is kept, in original pixels
def ink(n): return np.asarray(Image.open(f'{SRC}/{n}.png'))[..., 3] > 110
def poly(shape, pts, blur=0):
    m = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(m).polygon([tuple(p) for p in pts], fill=255)
    if blur: m = m.filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m)
def clean(a, least):          # dust that would only be noise at this size
    l, n = nd.label(a, np.ones((3, 3))); s = np.bincount(l.ravel()); keep = s >= least; keep[0] = False
    return keep[l]
def sdf(a):
    d = nd.distance_transform_edt(a) - nd.distance_transform_edt(~a)
    return np.clip(0.5 + d / (2 * R), 0, 1)
def small(f, z):
    h, w = f.shape; im = Image.fromarray((f * 255).astype(np.uint8))
    return np.asarray(im.resize((round(w * z), round(h * z)), Image.BOX if z < .6 else Image.LANCZOS))

# ---- the tree, the man in it, and what runs out of his mouth
T = clean(ink('m8'), 26); H, W = T.shape
MAN = [(1430,730),(1540,600),(1565,505),(1650,478),(1740,462),(1812,476),(1846,520),(1868,600),(1880,700),(1884,800),(1918,838),(1985,878),(2030,915),(2080,948),(2128,990),(2152,1040),(2154,1090),
       (2130,1150),(2092,1230),(2084,1300),(2088,1352),(2060,1400),(2050,1450),(2036,1496),(1900,1512),(1838,1482),(1806,1400),(1812,1290),(1806,1012),(1745,1000),(1590,1000),(1560,905),(1430,880)]
DRIP = [(1590,1000),(1745,1000),(1806,1012),(1812,1290),(1806,1440),(1790,1510),(1740,1545),(1620,1600),(1590,1500)]
man = poly(T.shape, MAN) > 127; drip = poly(T.shape, DRIP) > 127
box = (600, 0, 3600, 2855)
tree = T & ~man & ~drip
tree[1005:1600, 1590:1812] = False
# when the ink arrives: the way along the wood from the foot of the trunk
sil = np.asarray(Image.open(f'{SRC}/m88.png'))[..., 3] > 100
z = 8
sm = nd.zoom(sil.astype(np.float32), 1 / z, order=1)[:H // z, :W // z]; ti = nd.zoom(tree.astype(np.float32), 1 / z, order=1)[:H // z, :W // z]
mm = nd.zoom((man | drip).astype(np.float32), 1 / z, order=1)[:H // z, :W // z]
cost = np.where(sm > .4, 1.0, 5.0) - .35 * np.clip(ti * 2, 0, 1) + mm * 6
foot = [(1880 // z, x // z) for x in range(1950, 2420, 40)]
dist, _ = MCP_Geometric(cost.astype(np.float64)).find_costs(foot)
yy = np.arange(dist.shape[0])[:, None] * z
up = yy < 1800
k = np.clip((yy - 1700) / 260, 0, 1)
gu = .10 + .90 * np.clip(dist / np.percentile(dist[up & (ti > .1)], 99.5), 0, 1); gd = .66 * np.clip(dist / np.percentile(dist[~up & (ti > .1)], 99.5), 0, 1)
g = nd.gaussian_filter(gu * (1 - k) + gd * k, 2.0)
G = nd.zoom(g, z, order=1); G = np.pad(G, ((0, max(0, H - G.shape[0])), (0, max(0, W - G.shape[1]))), mode='edge')[:H, :W]

def cut(f, b, zz): return small(f[b[1]:b[3], b[0]:b[2]], zz)
tiles = {
    'tree': cut(sdf(tree), box, S),
    'grow': cut(G, box, S / 4),
    'man': cut(sdf(T & man), (1420, 440, 2180, 1540), S),
    'drip': cut(sdf(T & drip), (1580, 990, 1830, 1610), S),
    'clip': cut(poly(T.shape, MAN[:0] + [(600, 300), (1700, 300), (1812, 476), (1846, 520), (1868, 600), (1880, 700), (1884, 800), (1918, 838), (1985, 878), (2030, 915), (2080, 948), (2128, 990), (2152, 1040), (2154, 1090), (2130, 1150),
        (2092, 1230), (2084, 1300), (2088, 1352), (2060, 1400), (2050, 1450), (2036, 1496), (2020, 1700), (600, 1700)], 5) / 255.0, (1420, 440, 2180, 1540), S / 2),
}
def pack(tiles, order, width):
    x = y = row = 0; at = {}; pad = 4
    for n in order:
        h, w = tiles[n].shape
        if x + w > width: x = 0; y += row + pad; row = 0
        at[n] = (x, y, w, h); x += w + pad; row = max(row, h)
    A = np.zeros((y + row, width), np.uint8)
    for n, (x, y, w, h) in at.items(): A[y:y + h, x:x + w] = tiles[n]
    return A, at
t = tiles['tree'].shape
A = np.zeros((t[0], t[1] + 4 + 324), np.uint8); at = {}
def put(n, x, y): h, w = tiles[n].shape; A[y:y + h, x:x + w] = tiles[n]; at[n] = (x, y, w, h)
put('tree', 0, 0); X = t[1] + 4; put('man', X, 0); y = tiles['man'].shape[0] + 4; put('grow', X, y); y += tiles['grow'].shape[0] + 4; put('drip', X, y); put('clip', X + tiles['drip'].shape[1] + 4, y)
Image.fromarray(A).save(f'{SRC}/tree_atlas.png'); print('tree atlas', A.shape, at)

# ---- the face, and what it brings up
F = clean(ink('m7'), 26)
STREAM = [(1622,1588),(1636,1700),(1638,2010),(1648,2100),(1648,2440),(1655,2525),(1690,2640),(1690,2700),(2260,2700),(2246,2640),(2226,2500),(2238,2440),(2218,2200),(2238,2000),(2238,1820),(2222,1742),(2250,1722),(2250,1556),
          (2140,1566),(2060,1566),(1990,1578),(1900,1584),(1860,1572),(1800,1548),(1750,1562)]
st = poly(F.shape, STREAM) > 127
face = F & ~st
fbox = (960, 90, 3210, 2640)
# the stream, straightened between its own two edges, and joined end to end so that it can run
y0, y1, L = 1600, 2600, 1000  # it runs from under the lip
xl = lambda y: 1636 + (y - y0) / L * 54
xr = lambda y: 2246 + (y - y0) / L * -6
D = sdf(F & (poly(F.shape, STREAM) > 0)); D[(~st)] = np.minimum(D[~st], .3)
zz = .62; w = round(616 * zz); h = round(L * zz)
Y, Xn = np.mgrid[0:h, 0:w]; ys = y0 + (Y + .5) / h * L; un = (Xn + .5) / w
def col(yv): return nd.map_coordinates(D, [yv, (xl(yv) - 6) + un * (xr(yv) - xl(yv) + 12)], order=1)
over = 36  # the drawing goes on 36 below the piece that is used: that joins its end to its beginning
k = np.clip((ys - y0) / over, 0, 1); k = k * k * (3 - 2 * k)
c = col(ys) * k + col(np.clip(ys + L, None, y1 + over)) * (1 - k)
fs = small(sdf(face)[fbox[1]:fbox[3], fbox[0]:fbox[2]], S)
B = np.zeros((max(fs.shape[0], h), fs.shape[1] + 4 + w), np.uint8); B[:fs.shape[0], :fs.shape[1]] = fs; B[:h, fs.shape[1] + 4:] = (np.clip(c, 0, 1) * 255).astype(np.uint8)
Image.fromarray(B).save(f'{SRC}/face_atlas.png'); print('face atlas', B.shape, 'face', fs.shape, 'stream', (h, w))
for n in ('tree', 'face'):
    im = Image.open(f'{SRC}/{n}_atlas.png')
    for q in (60,):
        im.save(f'{ART}/arrive-{n}.webp', 'WEBP', quality=q, method=6); print(n, q, os.path.getsize(f'{ART}/arrive-{n}.webp') // 1024, 'KB')

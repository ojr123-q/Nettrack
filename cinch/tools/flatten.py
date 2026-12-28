# Apple refuses pictures with transparency, so the store pictures and the icon are saved without it. Needs Pillow.
import glob, os
from PIL import Image
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
for f in glob.glob('store/screenshots/*/*.png') + ['store/feature-graphic.png', 'store/icon-512.png', 'assets/icon-only.png']:
    Image.open(f).convert('RGB').save(f, optimize=True)

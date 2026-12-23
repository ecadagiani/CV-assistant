# Fonts

One family, [Iosevka Charon Mono](https://github.com/be5invis/Iosevka), under the SIL Open Font License (`public/licenses.txt`, served with the page). The files come from the npm package `@fontsource/iosevka-charon-mono` 5.3.1, which splits the family by alphabet. They are committed, so that the page asks no other host for them and ships only what it draws.

| File                                 | Holds                                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| `latin-400.woff2`, `latin-700.woff2` | the Latin subsets of the package, untouched                                                      |
| `icons-400.woff2`                    | the signs that the interface draws in one weight: `← → ↓ ↗ ↵ ↻ ⋮ ≡ ✓`. The menu sign `≡` is bold |

`src/styles/fonts.css` declares them, and `src/components/Glyph` names the signs. Latin has `↓` too, thicker in bold: its declared range leaves it out, so that the arrows keep the same line.

## Add a sign

The package keeps the signs in its math and symbols subsets, 82 kB for the first one. The commands below cut out the ones we use. They need Python: `pip install fonttools==4.69.1 brotli==1.2.1`, in a virtual environment.

```sh
npm pack @fontsource/iosevka-charon-mono@5.3.1
tar -xzf fontsource-iosevka-charon-mono-5.3.1.tgz
cd package/files

# ← → ↓ ↗ ↵ ↻ ⋮
pyftsubset iosevka-charon-mono-math-400-normal.woff2 --unicodes=2190,2192,2193,2197,21B5,21BB,22EE \
  --layout-features= --no-hinting --output-file=arrows.ttf
# ≡
pyftsubset iosevka-charon-mono-math-700-normal.woff2 --unicodes=2261 \
  --layout-features= --no-hinting --output-file=menu.ttf
# ✓
pyftsubset iosevka-charon-mono-symbols-400-normal.woff2 --unicodes=2713 \
  --layout-features= --no-hinting --output-file=check.ttf

pyftmerge --output-file=icons.ttf arrows.ttf menu.ttf check.ttf
fonttools ttLib.woff2 compress -o icons-400.woff2 icons.ttf
```

Then add the code of the sign to both `unicode-range` of the icons in `src/styles/fonts.css`: `glyphs.test.ts` fails when a glyph is in no declared range.

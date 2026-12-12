# LiuZexuanLzx.github.io

Personal academic homepage for Zexuan Liu, built as a dependency-free static
website for GitHub Pages.

## Pages

- `index.html` — homepage and current direction
- `research.html` — research focus and open question
- `work.html` — two selected projects with measurable outcomes
- `journey.html` — research experience, education, toolkit, and activities
- `contact.html` — email, GitHub, and CV

The site intentionally has no Publications section yet. Add one above **Selected
Work** when the first paper or preprint is available.

## Visual system

The design direction is a deep-blue watercolor interpretation of a mythic male
figure, combined with restrained editorial typography and scientific diagrams.

- one transparent statue image shared across pages;
- Page-specific figure scale, position, opacity, and color temperature;
- animated watercolor washes, caustics, bubbles, constellation lines, and rain;
- pointer ripples and shallow parallax;
- cross-document View Transitions where the browser supports them;
- reduced-motion and mobile fallbacks.

## Image credit

The mythic figure is based on **Statue of a Victorious Youth, back** from the
Getty Open Content Program. The source image is released under **CC0** and was
cropped, background-removed, recolored, and optimized for this website.

Source:
<https://commons.wikimedia.org/wiki/File:Statue_of_a_Victorious_Youth,_back_-_Getty_Museum_(77.AB.30).jpg>

The use of this image does not imply endorsement by the Getty Museum or the
Wikimedia Commons community. Full credit notes are also available in
`CREDITS.md`.

## Deploy

1. Create a public GitHub repository named `LiuZexuanLzx.github.io`.
2. Upload every file in this folder to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. The site will be available at <https://liuzexuanlzx.github.io>.

No build step or external JavaScript dependencies are required.

# Projects on the profile

`projects.json` is the whole gallery. Its order is the order on the page. The first project takes
the full width, the others go two in a row.

## Add a project

```bash
git pull
node scripts/add.mjs graph-viz ~/Desktop/shot.png "Five questions that made graph theory."
open scripts/preview.html
git add data assets README.md
git commit -m "feat: add graph-viz to the projects"
git push
```

Start with `git pull`, because the workflow commits new prices every day. The command checks that the
repository is public, takes the live link from its website field, copies the screenshot and rebuilds
the page. If something is wrong, it says what and changes nothing. A new project goes second,
right under the large one. Move its entry in `projects.json` to change that.

Run the command again with the same repository to update a project. A new screenshot starts without
`crop` and `lead`. New pictures need Pillow (`python3 -m pip install pillow`).

It also works without a computer. Upload a screenshot to `shots/`, add an entry to `projects.json`
on github.com and commit. The workflow does the rest in a few minutes.

```json
{
  "name": "Graph Viz",
  "text": "Five questions that made graph theory, each on a map you can change.",
  "repo": "graph-viz",
  "live": "https://graph-viz-one.vercel.app",
  "shot": "graph-viz.png"
}
```

| Field | Meaning |
| --- | --- |
| `name`, `text`, `repo`, `shot` | Required. `text` has two lines on a card, about 80 characters. |
| `live` | Where the card leads. Without it the card opens the repository, which has to be public. |
| `crop` | `[left, top, width]` in pixels of the screenshot. Cards are 16:10. The default is the full width from the top. |
| `lead` | The same for the large 16:9 picture, used when the project is first. The default is `crop`. |
| `draft` | `true` keeps the project off the page. Change it to `false` to show it, once the repository is public, or run the command with its repository. The screenshot is public from the first commit. |

`shot` can also be `{ "dark": "a.png", "light": "b.png" }` for a picture that follows the GitHub theme.

Everything in `assets/` and `pictures/` is generated, and so is the main `README.md`.

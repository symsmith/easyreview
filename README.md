# easyreview

Reads a branch commit by commit, in one self-contained HTML page: the list of commits, their messages and their diffs. Made for reviewing a pull request that is cut in small steps.

![The fourth of six steps: the list of steps on the left, the message and the diff of the current one on the right](docs/screenshot.png)

_[Allow `upsertQueryData` to accept a promise](https://github.com/reduxjs/redux-toolkit/pull/5680), a pull request of Redux Toolkit (MIT)._

```bash
pnpm install
node src/cli.ts main my-branch --repo ~/code/my-project --open
```

The page shows the commits of `my-branch` since it left `main`, without the merges, then the whole diff. It works offline and without a server. It holds the code of the changed files: treat it like the repository.

| Key       | Effect                                      |
| --------- | ------------------------------------------- |
| `→` / `←` | Next / previous commit                      |
| `s`       | Side by side, or one column                 |
| `w`       | Ignore whitespace, for moved or nested code |

Click a file in the list to go to its diff, the header of a file to fold it, and a folded line to see the code around a change.

The page puts forward the code that reaches the users of the product. Tests, translations, documentation, configuration and generated files come last in each step, greyed out and folded. The line counts of the steps leave them out: hover a count to see every category. `src/category.ts` holds the rules.

A step counts as read once it is opened. The steps already read are greyed out, and counted in the ring next to the title. The browser remembers them for each pull request, as long as their content stays the same.

## Options

| Option               | Effect                                                            |
| -------------------- | ----------------------------------------------------------------- |
| `-C`, `--repo <dir>` | Repository to read. Default: the current folder                   |
| `-t`, `--title`      | Title of the page. Default: the name of the branch                |
| `-u`, `--url`        | Link to the pull request                                          |
| `-o`, `--out <file>` | Where to write the page. Default: a private temporary folder      |
| `--open`             | Opens the page in the browser                                     |
| `--serve`            | Also serves the page on `localhost`, until the command is stopped |
| `-p`, `--port`       | Port for `--serve`. Default: 4970, or a free one when it is taken |

## Font

`~/.config/easyreview/config.json`, every field is optional:

```json
{
  "fontFamily": "'Fira Code', monospace",
  "fontSize": 14,
  "lineHeight": 22,
  "fontFeatures": "'calt', 'ss01'"
}
```

## Develop

Requires Node.js 24, which runs the TypeScript sources as they are: there is no build step.

| File                         | Role                                                            |
| ---------------------------- | --------------------------------------------------------------- |
| `src/git.ts`, `parse.ts`     | Read the commits, patches and files of the range                |
| `src/types.ts`               | The data shared by the command line and the page                |
| `src/category.ts`            | Sorts the files into code, tests, translations…                 |
| `src/bundle.ts`              | Bundles the page with the grammars of the changed files only    |
| `src/viewer/main.ts`         | State and shortcuts of the page. A new action goes in `actions` |
| `src/viewer/diff-view.ts`    | The diff itself, drawn by [`@pierre/diffs`](https://diffs.com)  |
| `src/viewer/step-list.ts`    | The list of commits and files                                   |
| `src/viewer/opened-steps.ts` | The steps already opened                                        |

`pnpm check` runs the formatter, the linter, the types and the tests.

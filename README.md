# Sbun Builds

A personal portfolio of open-source browser tools, AI streaming experiments, and build notes. The homepage and both notes are standalone HTML pages with shared styles. Project shortcuts, article navigation, and system-aware colors work with JavaScript disabled.

## Preview

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root, then open <http://127.0.0.1:8000/>.

## Check the site

Run `node --test` with Node.js 22 or newer. The checks run locally without network access. The validation workflow runs the same command on pushes and pull requests.

## Publish

The site is ready to serve from the root of the main branch with GitHub Pages. The canonical origin is <https://sbunbuilds.github.io/>. The validation workflow only checks the files.

## License

MIT. See [LICENSE](LICENSE).

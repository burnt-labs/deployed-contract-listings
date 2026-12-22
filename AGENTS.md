# deployed-contract-listings — AGENTS.md

Registry of deployed CosmWasm contracts on Xion. Powers the contract explorer/listing site deployed to GitHub Pages.

## GitHub Workflows

### `validate.yml`

**Triggered by:** Push to `main` (path filter: contracts + scripts), PRs

Validates `contracts.json` schema and contract data integrity.

### `deploy-site.yml`

**Triggered by:** Push to `main` (path filter: contracts + build scripts + docs), `workflow_dispatch`

Builds the site data and deploys to GitHub Pages.

## Upstream Triggers

None.

## Downstream Triggers

None.

## Adding a Contract Listing

Edit `contracts.json` following the existing schema. Push to main — validation runs automatically, then the site redeploys.

## Learned rules

<!-- tribunal:learned-rules:start -->
- Keep `actions/checkout`, `actions/setup-node`, `actions/configure-pages`, and `actions/upload-pages-artifact` pinned to full release commit SHAs with version comments (for example, `# v7.0.0`); keep checkout and setup-node pins consistent across all three workflows in `.github/workflows/`.

- Tribunal's data for this repository (review guidance, memory notes and feedback records) is kept at https://github.com/burnt-labs/deployed-contract-listings/tree/tribunal/data; what is kept and who can read it: https://github.com/burnt-labs/tribunal/blob/main/docs/data-policy.md. It is private: ask a Tribunal maintainer for read access.
<!-- tribunal:learned-rules:end -->

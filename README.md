# NORS render

Public runner repo for NORS Command Center: video rendering (render-2d, render-video)
and the scheduled crew shift / publish / daily sync calls. Public repos get free
GitHub Actions minutes. No secrets live in this code: NORS checks each run with a
GitHub OIDC token (this repo, branch main only). Stock-media keys are repository secrets.

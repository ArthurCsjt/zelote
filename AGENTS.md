# Architecture rules
- The operational Home owns its header and navigation; keep the shared Layout for other views to avoid duplicate headers and cross-screen visual changes.
- Home presentation is scoped to `.zh-home`; reuse existing cart and loan services rather than simulating physical locations or introducing a second data model.

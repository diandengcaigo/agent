## 1. Implementation

- [x] 1.1 Extend global draft review storage with resolution and executed-agent fields
- [x] 1.2 Add global review resolve/execute service functions
- [x] 1.3 Add `POST /api/agents/draft/reviews/[id]/resolve`
- [x] 1.4 Gate `POST /api/agents` when `draftReviewId` is supplied
- [x] 1.5 Require approved review in `/agents/new` before creating a draft-derived agent

## 2. Validation

- [x] 2.1 Add focused service and route tests
- [x] 2.2 Run focused Vitest, typecheck, eslint, and OpenSpec validate
- [x] 2.3 Sync numbered spec and roadmap

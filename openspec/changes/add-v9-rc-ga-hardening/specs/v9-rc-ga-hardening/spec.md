# V9 RC / GA hardening

## Requirements

### Release gate surface

The system SHALL expose V9 RC / GA hardening as a deterministic release-control
workflow.

The workflow SHALL freeze the RC candidate scope before any release-signoff
evidence is sealed.

### ABI sequencing

The release gate SHALL prepare the Node ABI before Node-owned validation runs.

The release gate SHALL prepare the Electron ABI before Electron-owned build or
package validation runs.

The release gate SHALL preserve the fixed validation order so operators do not
depend on memory to decide when to rebuild `better-sqlite3`.

### Release evidence

The system SHALL retain release notes, upgrade and rollback evidence, smoke
evidence, and archive lineage as part of the RC / GA hardening record.

The system SHALL keep RC observation facts separate from GA sign-off facts.

### Archive and tag governance

The system SHALL build the signed package archive from sealed release evidence
and the signed source.

The system SHALL create the immutable GA tag only after readiness and sign-off
are sealed.

The system SHALL treat RC and GA tags as immutable once published.

### Reuse and boundaries

The system SHALL reuse the existing V8 release record, customer-ready pack,
GA closeout plan, signed package archive, and ABI guard scripts.

The system SHALL also reuse the frozen WP6 evidence chain as the final
pre-release evidence source for V9.

The system SHALL NOT introduce a new release runtime, archive system, or V7
backport path.

The system SHALL NOT introduce a new product feature surface, payment path,
settlement runtime, or network-operations runtime.

# Component map

The kit document is the `duckglass` skill: `references/components.md` (need →
component → import entry → what not to write, and the token table). It is not copied
here. This file adds only what the product has on top of the kit.

## Need → component

Every need of the kit's tables: see the skill. Product pieces built from kit parts:

| Need | Use | Do not use |
| --- | --- | --- |
| <a product need the kit has no component for> | `<Component>` from `src/sections/<id>/…`, built from `<kit parts>` | <the local shortcut it replaces> |

## Blueprint slot → component

Kit slots are in each blueprint of the skill. Per entity of this product:

| Entity | Row | Icon and tone map | Items builder | Sheet | Facets |
| --- | --- | --- | --- | --- | --- |
| <entity> | `<EntityRow>` | `<ENTITY_STATUS>` | `<useEntityActionItems>` | `<entitySheet>` | `<useEntityFacets>` |

One row per entity. A second row component, map or builder for the same entity is a
defect.

## Gaps

Needs the kit could not meet. Each is reported to duckglass; the link goes here.

| Need | Nearest kit piece | Status |
| --- | --- | --- |

## Not classified yet

<Shared pieces of the app that are neither listed above nor known to be content.>

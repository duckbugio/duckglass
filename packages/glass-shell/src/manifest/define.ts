import {type GlassHandle, type GlassRouteHandle, glassRoute} from '../router/glassRoute';
import {DEV} from '../dev';
import type {ACCOUNT_ID} from './screen';
import type {GlassManifest} from './types';

export type DefinedManifest<SectionId extends string> = GlassManifest<SectionId> & {
    /** `glassRoute` whose `section` must be one of this manifest's (or the account). */
    route: (handle: GlassRouteHandle<SectionId | typeof ACCOUNT_ID>) => GlassHandle;
};

/**
 * Declares the manifest with its section ids as types: `home` must name a section, and
 * `manifest.route({section})` only accepts a declared one. Development builds also refuse
 * duplicate section ids and sections in an undeclared group.
 */
export function defineManifest<const SectionId extends string>(
    manifest: GlassManifest<SectionId>,
): DefinedManifest<SectionId> {
    if (DEV) {
        const ids = manifest.sections.map(({id}) => id);
        const groups = new Set(manifest.groups.map(({id}) => id));
        const duplicate = ids.find((id, index) => ids.indexOf(id) !== index);
        if (duplicate) throw new Error(`glass-shell: two sections are named "${duplicate}"`);
        const unresolved = manifest.sections.find(
            ({path, usePath}) => path.includes('/:') && !usePath,
        );
        if (unresolved)
            throw new Error(
                `glass-shell: section "${unresolved.id}" has the pattern "${unresolved.path}" as its path and no usePath to give its href`,
            );
        const stray = manifest.sections.find(({group}) => !groups.has(group));
        if (stray)
            throw new Error(
                `glass-shell: section "${stray.id}" is in group "${stray.group}", which the manifest does not declare`,
            );
    }
    return {...manifest, route: (handle) => glassRoute(handle)};
}

/**
 * Factories share one API so event handlers can call modules connected later.
 * Reject duplicate names before earlier and later consumers capture different callbacks.
 */
export function connectModules(session, factories) {
    const api = { session };
    for (const factory of factories) {
        const additions = factory(api);
        for (const key of Object.keys(additions)) {
            if (Object.hasOwn(api, key)) throw new Error(`${factory.name} duplicates API member "${key}"`);
        }
        Object.assign(api, additions);
    }
    return api;
}

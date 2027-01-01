/** The states of a config, for undo and redo. */
export function createHistory(limit = 100) {
    const states: string[] = [];
    // The index of the current state.
    let current = -1;

    return {
        record(state: string) {
            if (state !== states[current]) {
                states.splice(current + 1, Infinity, state);
                states.splice(0, states.length - limit);
                current = states.length - 1;
            }
        },
        undo: () => (current > 0 ? states[--current] : undefined),
        redo: () => (current < states.length - 1 ? states[++current] : undefined),
        canUndo: () => current > 0,
        canRedo: () => current < states.length - 1,
    };
}

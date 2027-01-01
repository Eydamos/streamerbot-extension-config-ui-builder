import { describe, expect, it } from "vitest";
import { createHistory } from "../../src/model/history";

describe("createHistory", () => {
    it("has nothing to undo or redo with less than two states", () => {
        const history = createHistory();
        expect([history.undo(), history.redo()]).toEqual([undefined, undefined]);
        history.record("a");
        expect([history.canUndo(), history.canRedo()]).toEqual([false, false]);
        expect(history.undo()).toBeUndefined();
    });

    it("goes back and forth", () => {
        const history = createHistory();
        history.record("a");
        history.record("b");
        expect(history.undo()).toBe("a");
        expect([history.canUndo(), history.canRedo()]).toEqual([false, true]);
        expect(history.redo()).toBe("b");
        expect(history.redo()).toBeUndefined();
    });

    it("does not record the current state again", () => {
        const history = createHistory();
        history.record("a");
        history.record("b");
        history.undo();
        history.record("a");
        expect(history.canRedo()).toBe(true);
        expect(history.canUndo()).toBe(false);
    });

    it("drops what could be redone when a new state follows an undo", () => {
        const history = createHistory();
        history.record("a");
        history.record("b");
        history.undo();
        history.record("c");
        expect(history.canRedo()).toBe(false);
        expect(history.undo()).toBe("a");
    });

    it("keeps at most 100 states", () => {
        const history = createHistory();
        for (let state = 1; state <= 101; state++) {
            history.record(String(state));
        }
        let oldest: string | undefined;
        let steps = 0;
        for (let state = history.undo(); state; state = history.undo()) {
            oldest = state;
            steps++;
        }
        expect([steps, oldest]).toEqual([99, "2"]);
    });
});

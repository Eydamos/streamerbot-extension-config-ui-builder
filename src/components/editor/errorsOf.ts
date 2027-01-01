import type { Ref } from "vue";
import type { Problem } from "../../validation/validateConfig";

/** The messages of one property, for the input that shows it. */
export const errorsOf = (problems: Ref<Problem[]>) => (property: string) =>
    problems.value.filter((problem) => problem.property === property).map((problem) => problem.message);

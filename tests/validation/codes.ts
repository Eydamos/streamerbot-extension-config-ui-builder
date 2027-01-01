import type { Field } from "../../src/model/types";
import { validateElement } from "../../src/validation/validateConfig";
import { config } from "./builders";

/** The problems of one field as "Code:property". */
export const codes = (field: Field): string[] =>
    validateElement(field, config([field])).map((problem) => `${problem.code}:${problem.property}`);

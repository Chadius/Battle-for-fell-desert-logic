import type { z } from "zod"
import {
    type DataLoadError,
    DataLoadErrorReason,
    type DataLoadIssue,
    type TDataObjectType,
} from "./dataLoadError.js"

export type SafeDeserializeResult<T> =
    | { isValid: true; value: T }
    | { isValid: false; issues: DataLoadIssue[] }

export interface DeserializedEntries<T> {
    deserializedEntries: T[]
    errors: DataLoadError[]
}

export const DataLoadService = {
    safeDeserializeWithSchema: <TSerialized, T>({
        schema,
        data,
        build,
    }: {
        schema: z.ZodType<TSerialized>
        data: unknown
        build: (serialized: TSerialized) => T
    }): SafeDeserializeResult<T> => {
        const result = schema.safeParse(data)
        if (!result.success) {
            return {
                isValid: false,
                issues: result.error.issues.map(convertZodIssue),
            }
        }
        return { isValid: true, value: build(result.data) }
    },
    deserializeEntries: <T>({
        entries,
        dataObjectType,
        safeDeserialize,
    }: {
        entries: unknown[]
        dataObjectType: TDataObjectType
        safeDeserialize: (data: unknown) => SafeDeserializeResult<T>
    }): DeserializedEntries<T> => {
        const deserializedEntries: T[] = []
        const errors: DataLoadError[] = []
        entries.forEach((entry, entryIndex) => {
            const result = safeDeserialize(entry)
            if (result.isValid) {
                deserializedEntries.push(result.value)
                return
            }
            errors.push({
                reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                dataObjectType,
                entryIndex,
                entryId: extractEntryId(entry),
                issues: result.issues,
            })
        })
        return { deserializedEntries, errors }
    },
    valueOrThrow: <T>({
        result,
        callerName,
    }: {
        result: SafeDeserializeResult<T>
        callerName: string
    }): T => {
        if (!result.isValid)
            throw new Error(
                `[${callerName}]: ${DataLoadService.describeIssues(result.issues)}`
            )
        return result.value
    },
    describeIssues: (issues: DataLoadIssue[]): string =>
        issues.map(describeIssue).join("; "),
}

const convertZodIssue = (issue: z.core.$ZodIssue): DataLoadIssue => ({
    path: issue.path.map((key) =>
        typeof key === "number" ? key : String(key)
    ),
    message: issue.message,
})

const describeIssue = (issue: DataLoadIssue): string =>
    issue.path.length === 0
        ? issue.message
        : `${issue.path.join(".")}: ${issue.message}`

const extractEntryId = (entry: unknown): string | undefined => {
    if (typeof entry !== "object" || entry === null || !("id" in entry))
        return undefined
    return typeof entry.id === "string" && entry.id !== ""
        ? entry.id
        : undefined
}

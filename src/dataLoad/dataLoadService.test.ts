import { describe, expect, it } from "vitest"
import { z } from "zod"
import {
    DataLoadService,
    type SafeDeserializeResult,
} from "./dataLoadService.js"
import { DataLoadErrorReason, DataObjectType } from "./dataLoadError.js"

interface Banner {
    id: string
    stripeCount: number
}

const bannerSchema = z.object({
    id: z.string(),
    stripes: z.object({ count: z.number() }),
})

const safeDeserializeBanner = (data: unknown): SafeDeserializeResult<Banner> =>
    DataLoadService.safeDeserializeWithSchema({
        schema: bannerSchema,
        data,
        build: (serialized) => ({
            id: serialized.id,
            stripeCount: serialized.stripes.count,
        }),
    })

describe("DataLoadService.safeDeserializeWithSchema", () => {
    describe("when the data matches the schema", () => {
        it("builds the value from the parsed data", () => {
            const result = safeDeserializeBanner({
                id: "red-banner",
                stripes: { count: 3 },
            })

            expect(result).toEqual({
                isValid: true,
                value: { id: "red-banner", stripeCount: 3 },
            })
        })
    })

    describe("when a nested field is the wrong type", () => {
        it("reports an issue whose path leads to that field", () => {
            const result = safeDeserializeBanner({
                id: "red-banner",
                stripes: { count: "three" },
            })

            expect(result).toEqual({
                isValid: false,
                issues: [
                    { path: ["stripes", "count"], message: expect.any(String) },
                ],
            })
        })
    })
})

describe("DataLoadService.deserializeEntries", () => {
    const callerDataObjectType = DataObjectType.SQUADDIE_ITEM
    const deserializeBanners = (entries: unknown[]) =>
        DataLoadService.deserializeEntries({
            entries,
            dataObjectType: callerDataObjectType,
            safeDeserialize: safeDeserializeBanner,
        })

    describe("when some entries are invalid", () => {
        const entries = [
            { id: "red-banner", stripes: { count: 3 } },
            { id: "torn-banner", stripes: {} },
        ]

        it("keeps the valid entries", () => {
            expect(deserializeBanners(entries).deserializedEntries).toEqual([
                { id: "red-banner", stripeCount: 3 },
            ])
        })

        it("reports each invalid entry with the object type it was given, its position and its id", () => {
            expect(deserializeBanners(entries).errors).toEqual([
                {
                    reason: DataLoadErrorReason.ENTRY_IS_INVALID,
                    dataObjectType: callerDataObjectType,
                    entryIndex: 1,
                    entryId: "torn-banner",
                    issues: [
                        {
                            path: ["stripes", "count"],
                            message: expect.any(String),
                        },
                    ],
                },
            ])
        })
    })

    describe("when an invalid entry has no usable id", () => {
        it.each([
            { description: "an entry with no id", entry: { stripes: {} } },
            {
                description: "an entry with an empty id",
                entry: { id: "", stripes: {} },
            },
            {
                description: "an entry with a numeric id",
                entry: { id: 7, stripes: {} },
            },
            { description: "an entry that is not an object", entry: "banner" },
        ])("reports only the position of $description", ({ entry }) => {
            expect(deserializeBanners([entry]).errors).toEqual([
                expect.objectContaining({ entryIndex: 0, entryId: undefined }),
            ])
        })
    })
})

describe("DataLoadService.valueOrThrow", () => {
    describe("when the entry was deserialized", () => {
        it("returns the value", () => {
            expect(
                DataLoadService.valueOrThrow({
                    result: safeDeserializeBanner({
                        id: "red-banner",
                        stripes: { count: 3 },
                    }),
                    callerName: "BannerService.deserialize",
                })
            ).toEqual({ id: "red-banner", stripeCount: 3 })
        })
    })

    describe("when the entry was invalid", () => {
        it("throws an error naming the caller and the field", () => {
            expect(() =>
                DataLoadService.valueOrThrow({
                    result: safeDeserializeBanner({
                        id: "torn-banner",
                        stripes: {},
                    }),
                    callerName: "BannerService.deserialize",
                })
            ).toThrow(/^\[BannerService\.deserialize]: stripes\.count: /)
        })
    })
})

describe("DataLoadService.describeIssues", () => {
    describe("when issues point at fields", () => {
        it("joins each issue's path and message into one line", () => {
            expect(
                DataLoadService.describeIssues([
                    { path: ["stripes", "count"], message: "expected number" },
                    { path: ["id"], message: "expected string" },
                ])
            ).toBe("stripes.count: expected number; id: expected string")
        })
    })

    describe("when an issue is about the whole entry", () => {
        it("describes it with the message alone", () => {
            expect(
                DataLoadService.describeIssues([
                    { path: [], message: "expected object" },
                ])
            ).toBe("expected object")
        })
    })
})

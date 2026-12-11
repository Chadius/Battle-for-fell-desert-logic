import { describe, expect, it } from "vitest"
import { MissionResourceLoader } from "./missionResourceLoader.js"
import {
    MissionEngineTestHarness,
    MissionEngineTestHarnessIds,
} from "../testUtils/mission/missionEngineTestHarness.js"
import { SquaddieItemService } from "../squaddieItem/squaddieItem.js"

type LoaderAddMethodName =
    | "addSquaddiesFromJson"
    | "addAttributeSheetsFromJson"
    | "addItemsFromJson"
    | "addMapsFromJson"
    | "addActionsFromJson"

interface LoaderSection {
    methodName: LoaderAddMethodName
    serializedEntry: { id: string }
}

const loaderAddMethodNames: LoaderAddMethodName[] = [
    "addSquaddiesFromJson",
    "addAttributeSheetsFromJson",
    "addItemsFromJson",
    "addMapsFromJson",
    "addActionsFromJson",
]

const findSerializedEntry = <T extends { id: string }>(
    entries: T[],
    id: string
): T => {
    const entry = entries.find((candidate) => candidate.id === id)
    if (entry == undefined)
        throw new Error(`[findSerializedEntry]: no entry ${id}`)
    return entry
}

const loaderSections: LoaderSection[] = [
    {
        methodName: "addSquaddiesFromJson",
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeSquaddies(),
            MissionEngineTestHarnessIds.lini.outOfBattleSquaddieId
        ),
    },
    {
        methodName: "addAttributeSheetsFromJson",
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeAttributeSheets(),
            MissionEngineTestHarnessIds.lini.attributeSheetId
        ),
    },
    {
        methodName: "addItemsFromJson",
        serializedEntry: SquaddieItemService.serialize(
            SquaddieItemService.new({ id: "healing-potion" })
        ),
    },
    {
        methodName: "addMapsFromJson",
        serializedEntry: findSerializedEntry(
            MissionEngineTestHarness.serializeMaps(),
            MissionEngineTestHarnessIds.mapId
        ),
    },
    {
        methodName: "addActionsFromJson",
        serializedEntry: MissionEngineTestHarness.serializedAction(
            MissionEngineTestHarnessIds.lini.scimitarActionId
        ),
    },
]

const misshapenData: {
    description: string
    data: unknown
    received: string
}[] = [
    { description: "null", data: null, received: "null" },
    { description: "a string", data: "squaddies.json", received: "string" },
    { description: "a number", data: 7, received: "number" },
    {
        description: "{ createdAt, data } wrapping null",
        data: { createdAt: "2026-12-10", data: null },
        received: "null",
    },
]

const supportedShapes: {
    description: string
    wrap: (serializedEntry: { id: string }) => unknown
}[] = [
    { description: "a single entry", wrap: (entry) => entry },
    { description: "a list of entries", wrap: (entry) => [entry] },
    {
        description: "{ createdAt, data } wrapping a single entry",
        wrap: (entry) => ({ createdAt: "2026-12-10", data: entry }),
    },
    {
        description: "{ createdAt, data } wrapping a list",
        wrap: (entry) => ({ createdAt: "2026-12-10", data: [entry] }),
    },
]

describe("MissionResourceLoader, when the data is not an entry, a list of entries, or { createdAt, data } wrapping either", () => {
    describe.each(misshapenData)("given $description", ({ data, received }) => {
        it.each(loaderAddMethodNames)(
            "%s reports one error naming what it received",
            (methodName) => {
                const loader = new MissionResourceLoader()

                const errors = loader[methodName](data)

                expect(errors).toEqual([
                    `expected an entry, a list of entries, or { createdAt, data } wrapping either; received ${received}`,
                ])
            }
        )
    })
})

describe("MissionResourceLoader, when the data is an entry, a list of entries, or { createdAt, data } wrapping either", () => {
    describe.each(supportedShapes)("given $description", ({ wrap }) => {
        it.each(loaderSections)(
            "$methodName reports no errors",
            ({ methodName, serializedEntry }) => {
                const loader = new MissionResourceLoader()

                const errors = loader[methodName](wrap(serializedEntry))

                expect(errors).toEqual([])
            }
        )

        it("addActionsFromJson adds the action", () => {
            const scimitarActionId =
                MissionEngineTestHarnessIds.lini.scimitarActionId
            const loader = new MissionResourceLoader()

            loader.addActionsFromJson(
                wrap(
                    MissionEngineTestHarness.serializedAction(scimitarActionId)
                )
            )

            expect(loader.squaddieActionManager?.has(scimitarActionId)).toBe(
                true
            )
        })
    })

    it.each(loaderAddMethodNames)(
        "%s reports no errors for an empty list",
        (methodName) => {
            const loader = new MissionResourceLoader()

            expect(loader[methodName]([])).toEqual([])
        }
    )
})
